import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { generate3DView, generateIsometricView } from "../../lib/ai.action";
import { isHostedUrl } from "../../lib/utils";
import { SHARE_STATUS_RESET_DELAY_MS } from "../../lib/constants";
import { createProject, getProjectById } from "../../lib/puter.action";
import { Box, Clock, Download, Layers, RefreshCcw, ScanSearch, Share2, X } from "lucide-react";
import { Button } from "~/components/ui/Button";
import { ReactCompareSlider, ReactCompareSliderImage } from "react-compare-slider";


//on the visualizer page we can see the image
//and we have also created an option for download as well as share
const VisualizerId = ()=>
{
    const navigate = useNavigate();
    const { id } = useParams();   //project id from the url /visualizer/:id

    const location = useLocation();
    const {initialImage, initialRender, name, floorPlanConfidence} = (location.state || {}) as VisualizerLocationState;

    const hasInitialGenerated = useRef(false);

    const [project, setProject] = useState<DesignItem | null>(null);
    const [isLoading, setLoading] = useState(true);
    const [isProcessing, setProcessing] = useState(false);
    const [currentImage, setCurrentImage] = useState<string | null>(initialRender || null);

    const [shareStatus, setShareStatus] = useState<"idle" | "copied">("idle");
    type Tab = "render" | "isometric" | "compare";
    const [tab, setTab] = useState<Tab>("render");
    const [isoStatus, setIsoStatus] = useState<"idle" | "working" | "error">("idle");

    //ISOMETRIC VIEW: ask the AI for a 3/4 "dollhouse" render, then save it with the project
    const handleIsometric = async() => {
        if(!project?.sourceImage || isoStatus === "working") return;
        try
        {
            setIsoStatus("working");
            setTab("isometric");
            const result = await generateIsometricView({ sourceImage: project.sourceImage, renderedImage: project.renderedImage || currentImage });
            console.log(`Isometric render took ${result.renderTimeMs} ms`);
            if(!result.isometricImage) { setIsoStatus("error"); return; }

            setProject({ ...project, isometricImage: result.isometricImage }); //show it straight away
            const saved = await createProject({ item: { ...project, isometricImage: result.isometricImage }, visibility: "private" });
            if(saved) setProject(saved);
            setIsoStatus("idle");
            setTab("isometric");
        }
        catch(e)
        {
            console.error(`Isometric render failed ${e}`);
            setIsoStatus("error");
        }
    }

    const handleBack = () => navigate('/');

    //EXPORT: download the render as a png
    //(we fetch it as a blob first, because browsers ignore "download" on images from another website)
    const exportUrl = tab === "isometric" ? project?.isometricImage : currentImage;
    const handleExport = async() => {
        if(!exportUrl) return;

        try
        {
            const blob = await (await fetch(exportUrl)).blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `roomify-${id || "design"}${tab === "isometric" ? "-isometric" : ""}.png`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
        }
        catch(e)
        {
            console.error(`Export failed ${e}`);
        }
    }

    //SHARE: copy the public link of the render (it is hosted on Puter, so anyone with the link can open it)
    const handleShare = async() => {
        const link = project?.renderedImage;
        if(!link || !isHostedUrl(link)) return;

        try
        {
            await navigator.clipboard.writeText(link);
            setShareStatus("copied");
            setTimeout(() => setShareStatus("idle"), SHARE_STATUS_RESET_DELAY_MS);
        }
        catch(e)
        {
            console.error(`Could not copy the link ${e}`);
        }
    }

    //1) load the project
    //ALWAYS check Puter for a saved version first (so a page reload shows the saved render
    //instead of rendering again and wasting credits)
    //only if nothing is saved yet (fresh upload) -> use the data passed from the upload page
    useEffect(() => {
        if(!id)
        {
            setLoading(false);
            return;
        }

        getProjectById({ id }).then((saved) => {
            if(saved)
            {
                setProject(saved);
                setCurrentImage(saved.renderedImage || null);
            }
            else if(initialImage)
            {
                setProject({
                    id,
                    name: name || null,
                    sourceImage: initialImage,
                    renderedImage: initialRender || null,
                    timestamp: Date.now(),
                    floorPlanConfidence: floorPlanConfidence ?? null,
                });
                setCurrentImage(initialRender || null);
            }
            setLoading(false);
        });
    }, [id]);

    //2) ask the AI to render it, then save the render to the project
    const runGeneration = async(item: DesignItem) => {
        if(!item.sourceImage)
        {
            return;
        }

        try
        {
            setProcessing(true);
            const result = await generate3DView({sourceImage: item.sourceImage});
            console.log(`AI render took ${result.renderTimeMs} ms`);

            if(result.renderedImage)
            {
                setCurrentImage(result.renderedImage);

                //update the project with rendered image (uploads it to hosting + saves via the worker)
                const saved = await createProject({
                    item: { ...item, renderedImage: result.renderedImage, renderTimeMs: result.renderTimeMs, timestamp: Date.now() },
                    visibility: "private",
                });

                if(saved)
                {
                    setProject(saved);
                    setCurrentImage(saved.renderedImage || result.renderedImage);
                }
            }
        }
        catch(error)
        {
            console.error(`Generation failed: ${error}`)
        }
        finally
        {
            setProcessing(false);
        }
    }

    //3) render only once, and only if the project has no render yet
    useEffect(() => {
        if(isLoading || !project || hasInitialGenerated.current)
        {
            return;
        }

        hasInitialGenerated.current = true;

        if(project.renderedImage)
        {
            return; //already rendered -> just show it
        }

        runGeneration(project); //ask ai to render it
    }, [isLoading, project]);

    const created = project?.timestamp ? new Date(project.timestamp).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null;
    const status = isProcessing ? "Rendering" : currentImage ? "Rendered" : isLoading ? "Loading" : "Not rendered";
    const tabs: { key: Tab; label: string; icon: typeof Box }[] = [
        { key: "render", label: "AI render", icon: Layers },
        { key: "isometric", label: "Isometric", icon: Box },
        { key: "compare", label: "Before / after", icon: ScanSearch },
    ];

    return(
        <div className="editor">
            {/* ---------- top bar ---------- */}
            <header className="editor-bar">
                <div className="bar-inner">
                    <button type="button" className="brand" onClick={handleBack} aria-label="Back to home">
                        <Box className="logo" />
                        <span className="name">Roomify</span>
                    </button>

                    <div className="bar-title">
                        <span className="project-name">{project?.name || "Untitled project"}</span>
                        <span className={`status ${status === "Rendered" ? "done" : status === "Rendering" ? "busy" : ""}`}>{status}</span>
                    </div>

                    <Button variant="ghost" size="sm" onClick={handleBack} className="exit">
                        <X className="icon" /> Close
                    </Button>
                </div>
            </header>

            <main className="editor-body">
                {/* ---------- stage: the big view with tabs ---------- */}
                <section className="stage" aria-label="Views">
                    <div className="stage-tabs" role="tablist">
                        {tabs.map(({ key, label, icon: Icon }) => (
                            <button
                                key={key}
                                type="button"
                                role="tab"
                                aria-selected={tab === key}
                                className={tab === key ? "active" : ""}
                                onClick={() => setTab(key)}
                            >
                                <Icon className="tab-icon" /> {label}
                            </button>
                        ))}
                    </div>

                    <div className={`stage-canvas ${tab === "compare" ? "is-compare" : ""}`}>
                        {/* AI render (top-down) */}
                        {tab === "render" && (
                            currentImage ? (
                                <img src={currentImage} alt="AI 3D render of the floor plan" className={`stage-img ${isProcessing ? "dim" : ""}`} />
                            ) : project?.sourceImage ? (
                                <img src={project.sourceImage} alt="Your floor plan" className="stage-img dim" />
                            ) : (
                                <p className="stage-empty">{isLoading ? "Loading your project…" : "This project couldn't be found."}</p>
                            )
                        )}

                        {/* isometric dollhouse view */}
                        {tab === "isometric" && (
                            project?.isometricImage ? (
                                <img src={project.isometricImage} alt="Isometric 3D view of the house" className={`stage-img ${isoStatus === "working" ? "dim" : ""}`} />
                            ) : (
                                <div className="stage-empty">
                                    <Box className="empty-icon" />
                                    <h3>See the whole house as a 3D model</h3>
                                    <p>
                                        {isoStatus === "error"
                                            ? "The isometric view couldn't be created. Check your Puter AI credits and try again."
                                            : "A three-quarter cutaway view of your house, like an architect's model. Built from your plan and the AI render."}
                                    </p>
                                    <Button size="sm" className="primary-action" onClick={handleIsometric} disabled={!project?.sourceImage || isoStatus === "working" || isProcessing}>
                                        Create isometric view
                                    </Button>
                                    <span className="note">Uses one AI render credit</span>
                                </div>
                            )
                        )}

                        {/* before / after slider */}
                        {tab === "compare" && (
                            project?.sourceImage && currentImage ? (
                                <ReactCompareSlider
                                    defaultValue={50}
                                    className="compare"
                                    style={{ width: "100%", height: "100%" }}
                                    itemOne={<ReactCompareSliderImage src={project.sourceImage} alt="Before: 2D floor plan" style={{ objectFit: "contain", background: "#ffffff" }} />}
                                    itemTwo={<ReactCompareSliderImage src={currentImage} alt="After: AI render" style={{ objectFit: "contain", background: "#ffffff" }} />}
                                />
                            ) : (
                                <p className="stage-empty">The comparison appears once the render is ready.</p>
                            )
                        )}

                        {/* busy overlay */}
                        {((tab === "render" && isProcessing) || (tab === "isometric" && isoStatus === "working")) && (
                            <div className="stage-overlay" role="status">
                                <div className="busy-card">
                                    <RefreshCcw className="spinner" />
                                    <span className="title">{tab === "render" ? "Rendering your plan…" : "Creating the isometric view…"}</span>
                                    <span className="subtitle">This usually takes 15 to 30 seconds</span>
                                </div>
                            </div>
                        )}

                        {tab === "compare" && project?.sourceImage && currentImage && (
                            <div className="compare-labels" aria-hidden="true">
                                <span>2D plan</span>
                                <span>AI render</span>
                            </div>
                        )}
                    </div>
                </section>

                {/* ---------- sidebar: details and actions ---------- */}
                <aside className="sidebar">
                    <div className="card">
                        <h2 className="card-title">{project?.name || "Untitled project"}</h2>
                        <p className="card-sub">{created ? `Created ${created} · Only you can see it` : "Only you can see this project"}</p>

                        <div className="actions">
                            <Button size="sm" onClick={handleExport} className="primary-action" disabled={!exportUrl || isProcessing}>
                                <Download className="w-4 h-4 mr-2" /> Download {tab === "isometric" ? "isometric view" : "render"}
                            </Button>
                            <Button size="sm" onClick={handleShare} className="secondary-action" disabled={!project?.renderedImage || !isHostedUrl(project.renderedImage)}>
                                <Share2 className="w-4 h-4 mr-2" /> {shareStatus === "copied" ? "Link copied" : "Copy share link"}
                            </Button>
                            {project?.isometricImage && (
                                <Button size="sm" onClick={handleIsometric} className="secondary-action" disabled={isoStatus === "working" || isProcessing}>
                                    <Box className="w-4 h-4 mr-2" /> New isometric view
                                </Button>
                            )}
                        </div>
                    </div>

                    <div className="card">
                        <h3 className="card-heading">AI results</h3>

                        <div className="metric">
                            <div className="metric-row">
                                <span>Floor plan check</span>
                                <strong>{project?.floorPlanConfidence != null ? `${(project.floorPlanConfidence * 100).toFixed(1)}%` : "—"}</strong>
                            </div>
                            {project?.floorPlanConfidence != null && (
                                <div className="bar" aria-hidden="true"><span style={{ width: `${project.floorPlanConfidence * 100}%` }} /></div>
                            )}
                            <p className="metric-note">Our MobileNetV2 model, run in your browser</p>
                        </div>

                        <div className="metric">
                            <div className="metric-row">
                                <span><Clock className="inline-icon" /> Render time</span>
                                <strong>{project?.renderTimeMs != null ? `${(project.renderTimeMs / 1000).toFixed(1)} s` : "—"}</strong>
                            </div>
                        </div>

                        <div className="metric">
                            <div className="metric-row">
                                <span>Views</span>
                                <strong>{[currentImage, project?.isometricImage].filter(Boolean).length} of 2</strong>
                            </div>
                        </div>
                    </div>
                </aside>
            </main>
        </div>
    )
}




export default VisualizerId