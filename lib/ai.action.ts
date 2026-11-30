import puter from "@heyputer/puter.js";
import { ROOMIFY_RENDER_PROMPT, IMAGE_RENDER_DIMENSION, AI_IMAGE_MODEL } from "./constants";

//turns any image url into a base64 data url so we can send it to the AI
export const fetchAsDataUrl = async (url: string): Promise<string> => {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Failed to fetch image: ${response.statusText}`);
    }

    const blob = await response.blob();

    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
};

//sends the 2D floor plan + prompt to the AI model and gets the 3D render back
//prompt is optional so we can test different prompts (baseline vs strict) for the results chapter
export const generate3DView = async ({ sourceImage, prompt = ROOMIFY_RENDER_PROMPT }: Generate3DViewParams) => {
    const startTime = performance.now(); //for measuring render time

    const dataUrl = sourceImage.startsWith("data:")
        ? sourceImage
        : await fetchAsDataUrl(sourceImage);

    //data url looks like: data:image/png;base64,AAAA...
    const base64Data = dataUrl.split(",")[1];
    const mimeType = dataUrl.split(";")[0].split(":")[1];

    if (!mimeType || !base64Data) {
        throw new Error("Invalid source image payload");
    }

    const response = await puter.ai.txt2img(prompt, {
        provider: "gemini",
        model: AI_IMAGE_MODEL,
        input_image: base64Data,
        input_image_mime_type: mimeType, //gemini needs this for raw base64
        ratio: { w: IMAGE_RENDER_DIMENSION, h: IMAGE_RENDER_DIMENSION },
    });

    //in the browser puter returns an <img> element, the image is in .src
    const rawImageUrl = (response as HTMLImageElement)?.src ?? null;

    const renderTimeMs = Math.round(performance.now() - startTime);

    if (!rawImageUrl) {
        return { renderedImage: null, renderedPath: undefined, renderTimeMs };
    }

    //puter's url is temporary, so convert it to a data url and host it ourselves later
    const renderedImage = rawImageUrl.startsWith("data:")
        ? rawImageUrl
        : await fetchAsDataUrl(rawImageUrl);

    return { renderedImage, renderedPath: undefined, renderTimeMs };
};
