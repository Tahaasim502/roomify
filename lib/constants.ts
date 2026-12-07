export const PUTER_WORKER_URL = import.meta.env.VITE_PUTER_WORKER_URL || "";

// Storage Paths
export const STORAGE_PATHS = {
    ROOT: "roomify",
    SOURCES: "roomify/sources",
    RENDERS: "roomify/renders",
} as const;

// Timing Constants (in milliseconds)
export const SHARE_STATUS_RESET_DELAY_MS = 1500;
export const PROGRESS_INCREMENT = 15;
export const REDIRECT_DELAY_MS = 600;
export const PROGRESS_INTERVAL_MS = 100;
export const PROGRESS_STEP = 5;

// UI Constants
export const GRID_OVERLAY_SIZE = "60px 60px";
export const GRID_COLOR = "#3B82F6";

// HTTP Status Codes
export const UNAUTHORIZED_STATUSES = [401, 403];

// Image Dimensions
export const IMAGE_RENDER_DIMENSION = 1024;

// AI model used for image-to-image rendering
export const AI_IMAGE_MODEL = "gemini-3.1-flash-image";

// Baseline prompt (simple) - compared against ROOMIFY_RENDER_PROMPT (strict) in our experiments
export const BASELINE_RENDER_PROMPT = "Convert this 2D floor plan into a top-down 3D render.";


//AI prompt we will be using behind
export const ROOMIFY_RENDER_PROMPT = `
TASK: Convert the input 2D floor plan into a **photorealistic, top‑down 3D architectural render**.

STRICT REQUIREMENTS (do not violate):
1) **REMOVE ALL TEXT**: Do not render any letters, numbers, labels, dimensions, or annotations. Floors must be continuous where text used to be.
2) **GEOMETRY MUST MATCH**: Walls, rooms, doors, and windows must follow the exact lines and positions in the plan. Do not shift or resize. Keep the same aspect ratio and outer boundary as the input image.
3) **TOP‑DOWN ONLY**: Orthographic top‑down view. No perspective tilt.
4) **CLEAN, REALISTIC OUTPUT**: Crisp edges, balanced lighting, and realistic materials. No sketch/hand‑drawn look.
5) **NO EXTRA CONTENT**: Do not add rooms, furniture, or objects that are not clearly indicated by the plan.

STRUCTURE & DETAILS:
- **Walls**: Extrude precisely from the plan lines. Consistent wall height and thickness.
- **Doors**: Convert door swing arcs into open doors, aligned to the plan.
- **Windows**: Convert thin perimeter lines into realistic glass windows.

FURNITURE & ROOM MAPPING (only where icons/fixtures are clearly shown):
- Bed icon → realistic bed with duvet and pillows.
- Sofa icon → modern sectional or sofa.
- Dining table icon → table with chairs.
- Kitchen icon → counters with sink and stove.
- Bathroom icon → toilet, sink, and tub/shower.
- Office/study icon → desk, chair, and minimal shelving.
- Porch/patio/balcony icon → outdoor seating or simple furniture (keep minimal).
- Utility/laundry icon → washer/dryer and minimal cabinetry.

STYLE & LIGHTING:
- Lighting: bright, neutral daylight. High clarity and balanced contrast.
- Materials: realistic wood/tile floors, clean walls, subtle shadows.
- Finish: professional architectural visualization; no text, no watermarks, no logos.
`.trim();

//prompt for the isometric "dollhouse" view (image 1 = floor plan for the layout, image 2 = top-down render for the materials)
export const ROOMIFY_ISOMETRIC_PROMPT = `
TASK: Create a photorealistic ISOMETRIC 3D CUTAWAY ("dollhouse") view of this house.

INPUTS:
- Image 1 is the 2D floor plan: follow its layout exactly (rooms, walls, doors, windows, stairs, car porch).
- Image 2 is a top-down 3D render of the same house: use its materials, colours and furniture style.

CAMERA:
- Three-quarter isometric view from an elevated diagonal angle (about 35-40 degrees down, rotated about 45 degrees).
- The whole house fully visible and centred, with a little empty space around it.

CUTAWAY:
- No roof. Walls cut at about half height so the inside of every room is visible.
- Keep wall thickness and depth visible so it clearly reads as a 3D model.

CONTENT:
- Realistic furniture only where the plan shows it (beds, sofas, dining table, kitchen counters, bathroom fittings, car).
- Wooden or tiled floors, warm interior lighting, soft realistic shadows, a few plants outside.
- Plain light grey background.
- NO text, labels, dimensions, watermarks or logos.
`.trim();
