import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { generate3DView } from "../../lib/ai.action";
import { isHostedUrl } from "../../lib/utils";
import { SHARE_STATUS_RESET_DELAY_MS } from "../../lib/constants";
import { createProject, getProjectById } from "../../lib/puter.action";
import { Box, Download, RefreshCcw, Share2, X } from "lucide-react";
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

    const handleBack = () => navigate('/');

    //EXPORT: download the render as a png
    //(we fetch it as a blob first, because browsers ignore "download" on images from another website)
    const handleExport = async() => {
        if(!currentImage) return;

        try
        {
            const blob = await (await fetch(currentImage)).blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `roomify-${id || "design"}.png`;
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

    return(
        <div className="visualizer">
            <nav className="topbar">
                <div className="brand">
                    <Box className="logo"/>
                    <span className="name">
                        Roomify
                    </span>
                </div>

                <Button variant="ghost" size="sm" onClick={handleBack} className="exit">
                    <X className="icon" /> Exit Editor  
                </Button>

            </nav>

            <section className="content">
                <div className="panel">
                <div className="panel-header">
                    <div className="panel-meta">
                        <p> Project </p>
                        <h2>{project?.name || 'Untitled project'}</h2>
                        <p className="note">
                            Created by you
                            {/* our AI results for this project */}
                            {project?.floorPlanConfidence != null && (
                                <> · ✓ Floor plan detected ({(project.floorPlanConfidence * 100).toFixed(1)}% sure)</>
                            )}
                            {project?.renderTimeMs != null && (
                                <> · Rendered in {(project.renderTimeMs / 1000).toFixed(1)}s</>
                            )}
                        </p>
                    </div>

                    <div className="panel-actions">
                        <Button size="sm" onClick={handleExport} className="export" disabled={!currentImage || isProcessing}>
                            <Download className="w-4 h-4 mr-2" /> Export
                        </Button>

                        <Button size="sm" onClick={handleShare} className="share" disabled={!project?.renderedImage || !isHostedUrl(project.renderedImage)}>
                            <Share2 className="w-4 h-4 mr-2"></Share2>
                            {shareStatus === "copied" ? "Link copied!" : "Share"}
                        </Button>
                    </div>
                </div>
                
                
                <div className={`render-area ${isProcessing ? 'is-processing' : ''}`}>
                    {currentImage ? (
                        <img src={currentImage} alt="AI Rendered Image" className="render-img" />
                    ): (
                        <div className="render-placeholder">
                            {project?.sourceImage && (
                                <img src={project.sourceImage} alt="original image" className="render-fallback"></img>

                            )}
                        </div>
                    )}
                    
                    {isProcessing && (
                        <div className="render-overlay">
                            <div className="rendering-card">
                                <RefreshCcw className="spinner" />
                                <span className="title">
                                    Rendering...
                                </span>

                                <span className="subtitle">
                                    Generating your 3D visualisation
                                </span>
                            </div>

                        </div>
                    )}
                </div>

                </div>

                {/* before / after slider: drag the middle line to compare the plan with the AI render */}
                {/* both images sit in the same fixed box and are shown whole (contain), so nothing gets zoomed or cropped */}
                <div className="panel compare">
                    <div className="panel-header">
                        <div className="panel-meta">
                            <p>Comparison</p>
                            <h3>Before and After</h3>
                        </div>
                        <div className="hint">Drag to compare</div>
                    </div>

                    <div className="compare-stage">
                        {project?.sourceImage && currentImage ? (
                            <ReactCompareSlider
                                defaultValue={50}
                                style={{ width: "100%", height: "75vh", backgroundColor: "#ffffff" }}
                                itemOne={
                                    <ReactCompareSliderImage src={project.sourceImage} alt="Before: 2D floor plan" style={{ objectFit: "contain" }} />
                                }
                                itemTwo={
                                    <ReactCompareSliderImage src={currentImage} alt="After: AI 3D render" style={{ objectFit: "contain" }} />
                                }
                            />
                        ) : (
                            <div className="compare-fallback">
                                {project?.sourceImage && (
                                    <img src={project.sourceImage} alt="Before" className="compare-img" />
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </section>
        </div>


    )
}




export default VisualizerId