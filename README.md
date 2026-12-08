# Roomify

**Turn a 2D floor plan into a top-down 3D render, with an AI model that checks the upload first.**

University of Lahore · Artificial Intelligence (CS13207) · Semester project

| 2D floor plan | Roomify AI render |
|---|---|
| ![2D floor plan](public/showcase/plan.jpg) | ![AI render](public/showcase/render.jpg) |

---

## What it does

1. **Upload** a floor plan (JPG or PNG, max 10 MB). File type and size are checked first.
2. **AI check:** our own trained model (MobileNetV2) decides if the image is really a floor plan. It runs in the browser with TensorFlow.js, so no server is needed. Non-floor-plans are rejected before any paid AI render is used.
3. **3D render:** an image AI model (Gemini, through Puter.js) turns the plan into a photorealistic top-down render, following a strict prompt (remove text, keep walls in place, no extra content).
4. **Compare and share:** a before/after slider, PNG export and a share link. Projects are saved privately in the user's own Puter account.

---

## Our AI model: floor plan detector

The main AI contribution of this project. Full code: [`ml/roomify_flloorplan_classifier.ipynb`](ml/roomify_flloorplan_classifier.ipynb) (Google Colab, T4 GPU).

### Data (about 5,600 images, balanced)

| Class | Source | Images |
|---|---|---|
| Floor plan | FloorPlansV2 (Hugging Face), built from CubiCasa5K | 2,831 |
| Not a floor plan | Caltech101 photos (2,200) + generated text documents (300) + generated charts (300) | 2,800 |

All images were converted to RGB and resized. Split: **70% train / 15% validation / 15% test**.

### Two approaches compared

| | Baseline | Proposed |
|---|---|---|
| Model | Small CNN from scratch (3 conv layers) | **MobileNetV2, transfer learning** (ImageNet weights) |
| Parameters | ~110K | ~2.2M |
| Training | 10 epochs, Adam | 5 epochs (frozen base) + 5 epochs fine-tuning top 30 layers (lr 1e-5) |

### Results on the hidden test set (847 images)

| Model | Accuracy | Precision | Recall | F1 |
|---|---|---|---|---|
| Baseline CNN | 95.2% | 97.8% | 92.5% | 95.1% |
| **MobileNetV2 (TL)** | **100%** | **100%** | **100%** | **100%** |

The baseline's mistakes were mostly **missed floor plans** (32 of 41 errors).

### Real-world test (new style, not in the dataset)

Three real Pakistani house plans (CAD style, with furniture icons and local labels):

| Plan | Baseline | MobileNetV2 |
|---|---|---|
| Ground floor | 6.3% (rejected) | 100% |
| Mumty floor | 58.3% (barely) | 99.7% |
| First floor | 19.8% (rejected) | 99.9% |

The baseline learned the training style only. Transfer learning generalised to a new style.

### In the browser

The model was converted to TensorFlow.js (~9 MB) and runs on the user's device. Browser preprocessing was matched to training (step-by-step smooth downscaling), which fixed a mismatch where one plan dropped from 100% to 54.6%.

---

## Render comparison (qualitative)

| Criterion | Gemini (used in app) | Qwen-Image-Edit |
|---|---|---|
| Text removed | Yes | Yes |
| Rooms in correct positions | Mostly | Partly |
| Stairs match the plan | Yes | No (changed to spiral) |
| Extra content | Minor (one table) | Stair type changed, terrace moved |

Gemini followed the plan's geometry more closely, so it is used in the app.

---

## Tech stack

- **Frontend:** React 19, React Router 8, TypeScript, Vite, Tailwind CSS
- **AI in browser:** TensorFlow.js (our MobileNetV2 floor plan detector)
- **Render, auth and storage:** Puter.js (`puter.ai.txt2img`, `puter.auth`, `puter.kv`, Puter hosting)
- **Training:** Python, TensorFlow/Keras, Hugging Face Datasets, scikit-learn (Google Colab)
- **UI:** lucide-react icons, react-compare-slider

## Project structure

```
app/
  routes/home.tsx            landing page, upload, project list
  routes/visualizer.$id.tsx  render, before/after slider, export, share
  components/Upload.tsx      type/size checks + AI floor plan check
lib/
  floorplan.model.ts         loads our TF.js model, checkFloorPlan()
  ai.action.ts               3D render with the image AI model
  puter.action.ts            save / list / get projects (puter.kv)
  puter.hosting.ts           upload images to Puter hosting
  constants.ts               render prompt, model name, settings
public/models/floorplan/     trained model (TensorFlow.js format)
ml/                          Colab notebook: data, training, evaluation, export
```

## Run it locally

```bash
npm install
npm run dev
```

Open http://localhost:5173 and log in with a Puter account. No `.env` is needed.

## Limitations

- Renders use the logged-in user's Puter AI credits (only a few free renders per account), so the render comparison is small and qualitative.
- The detector's test set is easy (most negatives are photos). The real-world plan test is the fairer check.
- Renders do not always keep the plan's exact proportions.

## Credits

- Base app structure follows the JavaScript Mastery "Roomify" tutorial. The floor plan detector, its training and evaluation, the browser integration, input validation, direct storage, and the redesign were added in this project.
- Datasets: CubiCasa5K (via FloorPlansV2 on Hugging Face), Caltech101.
- AI tools (Claude) were used to help with code and debugging. See the report's AI tools disclosure.


## Made By
- Muhammad Taha
