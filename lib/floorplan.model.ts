import type * as TF from "@tensorflow/tfjs";

//our trained MobileNetV2 floor plan detector (converted from Colab to TensorFlow.js)
const MODEL_URL = "/models/floorplan/model.json";
const MODEL_INPUT_SIZE = 224;

//how sure the model must be before we accept the image as a floor plan
export const FLOORPLAN_THRESHOLD = 0.8;

//tensorflow only works in the browser, so we load it lazily (never on the server / SSR)
let tfPromise: Promise<typeof TF> | null = null;
const getTf = () => {
    if (!tfPromise) {
        tfPromise = import("@tensorflow/tfjs");
    }
    return tfPromise;
};

//load the model only once and reuse it for every upload
let modelPromise: Promise<TF.GraphModel> | null = null;
const loadModel = async () => {
    if (!modelPromise) {
        const tf = await getTf();
        modelPromise = tf.loadGraphModel(MODEL_URL);
    }
    return modelPromise;
};

//turn the base64 image into an <img> element
const loadImage = (dataUrl: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Could not read the image"));
        img.src = dataUrl;
    });

//shrink the image to 224x224 smoothly (like PIL did in Colab)
//big images are halved step by step so thin floor plan lines don't disappear
const resizeToCanvas = (img: HTMLImageElement): HTMLCanvasElement => {
    let source: HTMLImageElement | HTMLCanvasElement = img;
    let width = img.naturalWidth;
    let height = img.naturalHeight;

    while (width / 2 > MODEL_INPUT_SIZE && height / 2 > MODEL_INPUT_SIZE) {
        width = Math.round(width / 2);
        height = Math.round(height / 2);
        const step = document.createElement("canvas");
        step.width = width;
        step.height = height;
        const stepCtx = step.getContext("2d")!;
        stepCtx.imageSmoothingQuality = "high";
        stepCtx.drawImage(source, 0, 0, width, height);
        source = step;
    }

    const canvas = document.createElement("canvas");
    canvas.width = MODEL_INPUT_SIZE;
    canvas.height = MODEL_INPUT_SIZE;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";                                   //transparent PNGs get a white background
    ctx.fillRect(0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);
    return canvas;
};

export type FloorPlanCheck = {
    isFloorPlan: boolean;
    confidence: number; //0 to 1, how sure the model is that it IS a floor plan
};

//main function: is this uploaded image a floor plan?
export const checkFloorPlan = async (dataUrl: string): Promise<FloorPlanCheck> => {
    const tf = await getTf();
    const model = await loadModel();
    const canvas = resizeToCanvas(await loadImage(dataUrl));

    //tf.tidy cleans up the temporary tensors so we don't leak memory
    const output = tf.tidy(() => {
        const batch = tf.browser.fromPixels(canvas, 3).toFloat().expandDims(0); //[1, 224, 224, 3], pixels 0-255
        return model.predict(batch) as TF.Tensor;                              //preprocessing is inside the model
    });

    const confidence = (await output.data())[0];
    output.dispose();

    return { isFloorPlan: confidence >= FLOORPLAN_THRESHOLD, confidence };
};
