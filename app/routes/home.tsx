import { ArrowRight, ArrowUpRight, Clock } from "lucide-react";
import Navbar from "../components/Navbar";
import type { Route } from "./+types/home";
import { Button } from "~/components/ui/Button";
import { Layers } from "lucide-react";
import { useNavigate, useOutletContext } from "react-router";
import { ReactCompareSlider, ReactCompareSliderImage } from "react-compare-slider";
import Upload from "../components/Upload";
import { useEffect, useState } from "react";
import { createProject, getProjects } from "../../lib/puter.action";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Roomify | AI floor plan to 3D render" },
    { name: "description", content: "Upload a 2D floor plan, our AI checks it and turns it into a 3D render." },
  ];
}



export default function Home() {
  //takes the current url provided and stores it
  const navigate = useNavigate();


  const [projects, setProjects] = useState<DesignItem[]>([]);

  const { isSignedIn } = useOutletContext<AuthContext>();

  //load the user's saved projects when they are signed in
  //(runs again after logging in / out, so the list always matches the account)
  useEffect(() => {
    if(!isSignedIn)
    {
      setProjects([]);
      return;
    }
    getProjects().then(setProjects);
  }, [isSignedIn]);


  //changes the url into custom url using dynamic routing
  //base64 is used for converting the image into long text based form, so that we can call an API(process the data mainly in JSON format) and process it 
  const handleUploadComplete = async(base64Image: string, floorPlanConfidence?: number | null) =>
  {
    const newId = Date.now().toString();
    const name = `Residence ${newId}`;
    
    const newItem = {
      id: newId, name, sourceImage: base64Image, 
      renderedImage : undefined,
      timestamp: Date.now(),
      floorPlanConfidence: floorPlanConfidence ?? null, //saved so we can show it on the project page

    }

    const saved = await createProject({item: newItem, visibility: 'private'});

    if(!saved)
    {
      console.error("Failed to create project");
      return false;
    }

    setProjects((prev) => [saved, ...prev]); //use the saved version (it has the hosted image urls)


    navigate(`/visualizer/${newId}`, {
      state:{
        initialImage: saved.sourceImage,
        initialRender: saved.renderedImage || null,
        name,
        floorPlanConfidence: floorPlanConfidence ?? null
      }
    });
    return true;
  }
  return (
  <div className="home"> 
    <Navbar />
    <section className="hero">
      <div className="hero-grid">
        <div className="hero-copy">
          <div className="announce">
            <div className="dot">
              <div className="pulse"></div>
            </div>
            <p>Powered by our own AI model</p>
          </div>
          <h1>Turn a flat floor plan into a home you can see</h1>

          <p className="subtitle">
            Drop in your 2D floor plan. Our AI checks it, then turns it into a top-down
            3D render you can compare, download and share.
          </p>

          <div className="actions">
            <a href="#upload" className="cta">
              Upload a floor plan <ArrowRight className="icon" />
            </a>
            <a href="#how-it-works" className="demo">See how it works</a>
          </div>
        </div>

        {/* real example: one of our test plans and its AI render, drag to compare */}
        <div className="showcase">
          <div className="sheet">
            <span className="tag before">2D plan</span>
            <span className="tag after">AI render</span>
            <ReactCompareSlider
              defaultValue={50}
              style={{ width: "100%", aspectRatio: "480 / 752", borderRadius: "4px" }}
              itemOne={<ReactCompareSliderImage src="/showcase/plan.jpg" alt="2D ground floor plan" />}
              itemTwo={<ReactCompareSliderImage src="/showcase/render.jpg" alt="The same house as an AI 3D render" />}
            />
          </div>
          <p className="caption">Drag the line to compare. A real ground floor plan and its Roomify render.</p>
        </div>
      </div>

      <div className="upload-shell" id="upload">
        <div className="grid-overlay"></div>
        <div className="upload-card">
          <div className="upload-head">
            <div className="upload-icon">
              <Layers className="icon" />
            </div>
            <h3>Upload your floor plan</h3>
            <p>Supports JPG and PNG formats up to 10MB</p>
          </div>
          <Upload onComplete={(handleUploadComplete)
          }/>
        </div>
      </div>


    </section>

    {/* ---------- PRODUCT: how it works ---------- */}
    <section className="info-section" id="how-it-works">
      <div className="info-inner">
        <p className="eyebrow">Product</p>
        <h2>How Roomify works</h2>
        <div className="info-grid four">
          <div className="info-card">
            <span className="step">01</span>
            <h3>Upload your plan</h3>
            <p>Drop a 2D floor plan (JPG or PNG, up to 10MB). Only real image files are accepted.</p>
          </div>
          <div className="info-card">
            <span className="step">02</span>
            <h3>AI checks it</h3>
            <p>Our own trained model checks it is really a floor plan, right in your browser, in under a second.</p>
          </div>
          <div className="info-card">
            <span className="step">03</span>
            <h3>3D render</h3>
            <p>An AI image model turns the plan into a photorealistic top-down 3D render, keeping the walls and rooms in place.</p>
          </div>
          <div className="info-card">
            <span className="step">04</span>
            <h3>Compare and share</h3>
            <p>Drag the before / after slider, export the render as a PNG, or copy a link to share it.</p>
          </div>
        </div>
      </div>
    </section>

    {/* ---------- OUR AI: the model we trained ---------- */}
    <section className="info-section alt" id="our-ai">
      <div className="info-inner">
        <p className="eyebrow">Our AI</p>
        <h2>A floor plan detector we trained ourselves</h2>
        <p className="lead">
          Before any render, a MobileNetV2 model (transfer learning) checks the upload. It was trained on about 5,600 images
          and compared against a small CNN built from scratch. It runs fully in your browser with TensorFlow.js.
        </p>
        <div className="info-grid four">
          <div className="stat-card"><span className="stat">100%</span><p>Test accuracy (847 images)</p></div>
          <div className="stat-card"><span className="stat">95.2%</span><p>Baseline CNN, for comparison</p></div>
          <div className="stat-card"><span className="stat">3 / 3</span><p>Real Pakistani floor plans detected (baseline: 1 / 3)</p></div>
          <div className="stat-card"><span className="stat">~9 MB</span><p>Runs on your device, no server needed</p></div>
        </div>
      </div>
    </section>

    {/* ---------- PRICING ---------- */}
    <section className="info-section" id="pricing">
      <div className="info-inner">
        <p className="eyebrow">Pricing</p>
        <h2>Free to use</h2>
        <div className="price-card">
          <div className="price-head">
            <h3>Student</h3>
            <span className="price">Free</span>
          </div>
          <ul>
            <li>✓ Unlimited floor plan checks (our model runs on your device)</li>
            <li>✓ AI 3D renders using your own Puter account credits</li>
            <li>✓ Private project storage in your Puter account</li>
            <li>✓ Before / after slider, PNG export and share links</li>
          </ul>
          <a href="#upload" className="cta">Start building</a>
        </div>
      </div>
    </section>

    <section className="projects" id="projects">
      <div className="section-inner">
        <div className="section-head">
          <div className="copy">
            <h2>Projects</h2>
            <p>Your saved floor plans and their 3D renders. Only you can see them.</p>
          </div>
        </div>

        <div className="projects-grid">
            {projects.length === 0 && (
              <p style={{ color: "#71717a" }}>{isSignedIn ? "No projects yet. Upload a floor plan above to start." : "Log in to see your projects."}</p>
            )}
            {projects.map(({id, name, renderedImage, sourceImage, timestamp}) => (
              <div key={id} className="project-card group" onClick={() => navigate(`/visualizer/${id}`)} style={{ cursor: "pointer" }}>
                <div className="preview">
                  <img src={renderedImage || sourceImage} alt="Project"></img>
                  <div className="badge">
                    <span>{renderedImage ? "Rendered" : "Not rendered"}</span>
                  </div>
                </div>

                <div className="card-body">
                  <div>
                    <h3>{name}</h3>
                    <div className="meta">
                      <Clock size={12} />
                      <span> {new Date(timestamp).toLocaleDateString('en-GB')}</span>
                      <span>By you</span>
                    </div>
                  </div>

                  <div className="arrow">
                    <ArrowUpRight size={18}/>
                  </div>
                </div>

              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
    
    )
}
