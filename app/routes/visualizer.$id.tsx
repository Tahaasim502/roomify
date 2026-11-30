import React from "react";
import { useLocation } from "react-router";


//on the visualizer page we can see the image
const VisualizerId = ()=>
{
    const location = useLocation();
    const {initialImage, name} = location.state || {};
    return(
        <section>
            <h1>{name || 'Untitled Project'}</h1>

            <div className="visualiser">
                {initialImage && (
                    <div className="image-container">
                        <h2>Source Image</h2>
                        <img src={initialImage} alt="source" />
                    </div>
                )}
            </div>
        </section>

    )
}

export default VisualizerId