import puter from "@heyputer/puter.js";
import { ROOMIFY_RENDER_PROMPT, ROOMIFY_ISOMETRIC_PROMPT, IMAGE_RENDER_DIMENSION, AI_IMAGE_MODEL } from "./constants";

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

//read the width/height of the uploaded plan so the render keeps the same shape (tall plan -> tall render)
const getImageSize = (dataUrl: string) =>
    new Promise<{ w: number; h: number }>((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
        img.onerror = () => resolve({ w: 1, h: 1 }); //fallback: square
        img.src = dataUrl;
    });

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

    //scale the plan's shape so the longest side = IMAGE_RENDER_DIMENSION (e.g. 671x1280 -> 538x1024)
    const size = await getImageSize(dataUrl);
    const scale = IMAGE_RENDER_DIMENSION / Math.max(size.w, size.h);
    const ratio = { w: Math.round(size.w * scale), h: Math.round(size.h * scale) };

    const response = await puter.ai.txt2img(prompt, {
        provider: "gemini",
        model: AI_IMAGE_MODEL,
        input_image: base64Data,
        input_image_mime_type: mimeType, //gemini needs this for raw base64
        ratio, //same shape as the uploaded plan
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

//ISOMETRIC VIEW: a second AI render in a 3/4 "dollhouse" style
//the plan gives the layout, the top-down render (if we have one) gives the materials, so both views match
export const generateIsometricView = async ({ sourceImage, renderedImage }: { sourceImage: string; renderedImage?: string | null }) => {
    const startTime = performance.now();

    const toDataUrl = (url: string) => (url.startsWith("data:") ? Promise.resolve(url) : fetchAsDataUrl(url));
    const inputs = [await toDataUrl(sourceImage)];
    if (renderedImage) inputs.push(await toDataUrl(renderedImage));

    const response = await puter.ai.txt2img(ROOMIFY_ISOMETRIC_PROMPT, {
        provider: "gemini",
        model: AI_IMAGE_MODEL,
        input_images: inputs, //data urls carry their own image type
        ratio: { w: IMAGE_RENDER_DIMENSION, h: Math.round(IMAGE_RENDER_DIMENSION * 0.8) }, //landscape, like an architectural presentation
    });

    const rawImageUrl = (response as HTMLImageElement)?.src ?? null;
    const renderTimeMs = Math.round(performance.now() - startTime);
    if (!rawImageUrl) return { isometricImage: null, renderTimeMs };

    const isometricImage = rawImageUrl.startsWith("data:") ? rawImageUrl : await fetchAsDataUrl(rawImageUrl);
    return { isometricImage, renderTimeMs };
};
