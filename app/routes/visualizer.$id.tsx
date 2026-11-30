import React, { useEffect, useRef, useState } from "react";
import { useFetcher, useLocation, useNavigate } from "react-router";
import { generate3DView } from "../../lib/ai.action";
import { Box, Download, RefreshCcw, Share2, X } from "lucide-react";
import { Button } from "~/components/ui/Button";


//on the visualizer page we can see the image
//and we have also created an option for download as well as share
const VisualizerId = ()=>
{
    const navigate = useNavigate();

    const location = useLocation();
    const {initialImage, initialRender, name} = location.state || {};

    const hasInitialGenerated = useRef(false);

    const [isProcessing, setProcessing] = useState(false);
    const [currentImage, setCurrentImage] = useState<string | null>(initialRender || null);

    const handleBack = () => navigate('/');

    const runGeneration = async() => {
        if(!initialImage)
        {
            return;
        }

        try
        {
            setProcessing(true);
            const result = await generate3DView({sourceImage: initialImage});

            if(result.renderedImage)
            {
                setCurrentImage(result.renderedImage);

                //update the project with rendered image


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


    //keep track of the changes
    useEffect(() =>{
        if(!initialImage|| hasInitialGenerated.current)
        {
            return;
        }

        if(initialRender)
        {
            setCurrentImage(initialRender); //already rendered show the image
            hasInitialGenerated.current = true;
            return;//stop
        }

        hasInitialGenerated.current = true;
        runGeneration(); //ask ai to render it

    }, [initialImage, initialRender])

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
                        <h2>{'Untitled project'}</h2>
                        <p className="note">
                            Created by you
                        </p>
                    </div>

                    <div className="panel-actions">
                        <Button size="sm" onClick={() => {}} className="export" disabled={!currentImage}>
                            <Download className="w-4 h-4 mr-2" /> Export
                        </Button>

                        <Button size="sm" onClick={() => {}} className="share">
                            <Share2 className="w-4 h-4 mr-2"></Share2>
                            Share
                        </Button>
                    </div>
                </div>
                
                
                <div className={`render-area ${isProcessing ? 'is-processing' : ''}`}>
                    {currentImage ? (
                        <img src={currentImage} alt="AI Rendered Image" className="render-img" />
                    ): (
                        <div className="render-placeholder">
                            {initialImage && (
                                <img src={initialImage} alt="original image" className="render-fallback"></img>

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
            </section>
        </div>


    )
}




export default VisualizerId