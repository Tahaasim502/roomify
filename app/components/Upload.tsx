import { CheckCircle2, ImageIcon, UploadIcon } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useOutletContext } from "react-router";
import {
    PROGRESS_INCREMENT,
    PROGRESS_INTERVAL_MS,
    REDIRECT_DELAY_MS,
} from "../../lib/constants";
import { checkFloorPlan } from "../../lib/floorplan.model";

//only these image types and max 10MB are allowed
const ALLOWED_TYPES = ["image/jpeg", "image/png"];
const MAX_FILE_SIZE = 10 * 1024 * 1024;

type UploadProps = {
    onComplete?: (base64Data: string, floorPlanConfidence?: number | null) => void;
};

const Upload = ({ onComplete = () => {} }: UploadProps) => {
    const [file, setFile] = useState<File | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [progress, setProgress] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const redirectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const { isSignedIn } = useOutletContext<AuthContext>();

    const clearUploadTimers = () => {
        if (progressIntervalRef.current) {
            clearInterval(progressIntervalRef.current);
            progressIntervalRef.current = null;
        }

        if (redirectTimeoutRef.current) {
            clearTimeout(redirectTimeoutRef.current);
            redirectTimeoutRef.current = null;
        }
    };

    useEffect(() => clearUploadTimers, []);

    const processFile = (selectedFile: File) => {
        if (!isSignedIn) return;

        setError(null);

        //1) basic checks before anything else: file type and size
        if (!ALLOWED_TYPES.includes(selectedFile.type)) {
            setError("Only JPG and PNG images are allowed.");
            return;
        }
        if (selectedFile.size > MAX_FILE_SIZE) {
            setError("File is too large. Maximum size is 10MB.");
            return;
        }

        clearUploadTimers();
        setFile(selectedFile);
        setProgress(0);

        const reader = new FileReader();
        reader.onload = async () => {
            const base64Data = reader.result;
            if (typeof base64Data !== "string") return;

            //2) our AI model checks if the image is actually a floor plan
            let floorPlanConfidence: number | null = null;
            try {
                const result = await checkFloorPlan(base64Data);
                floorPlanConfidence = result.confidence;
                console.log(`Floor plan confidence: ${(result.confidence * 100).toFixed(1)}%`);

                if (!result.isFloorPlan) {
                    setError(`This doesn't look like a floor plan (only ${(result.confidence * 100).toFixed(1)}% sure). Please upload a 2D floor plan.`);
                    setFile(null);
                    setProgress(0);
                    return;
                }
            } catch (e) {
                //if the model fails to load we don't block the user, we just log it
                console.error(`Floor plan check failed ${e}`);
            }

            progressIntervalRef.current = setInterval(() => {
                setProgress((currentProgress) => {
                    const nextProgress = Math.min(currentProgress + PROGRESS_INCREMENT, 100);

                    if (nextProgress === 100) {
                        if (progressIntervalRef.current) {
                            clearInterval(progressIntervalRef.current);
                            progressIntervalRef.current = null;
                        }

                        redirectTimeoutRef.current = setTimeout(() => {
                            onComplete(base64Data, floorPlanConfidence);
                            redirectTimeoutRef.current = null;
                        }, REDIRECT_DELAY_MS);
                    }

                    return nextProgress;
                });
            }, PROGRESS_INTERVAL_MS);
        };
        reader.onerror = () => {
            setFile(null);
            setProgress(0);
        };
        reader.readAsDataURL(selectedFile);
    };

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        const selectedFile = event.target.files?.[0];
        if (isSignedIn && selectedFile) processFile(selectedFile);
        event.target.value = "";
    };

    const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        if (isSignedIn) setIsDragging(true);
    };

    const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDragging(false);
        const droppedFile = event.dataTransfer.files?.[0];
        if (isSignedIn && droppedFile) processFile(droppedFile);
    };

    return (
        <div className="upload">
            {!file ? (
                <div
                    className={`dropzone ${isDragging ? "is-dragging" : ""}`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                >
                    <input
                        type="file"
                        className="drop-input"
                        accept=".jpg,.jpeg,.png"
                        disabled={!isSignedIn}
                        onChange={handleChange}
                    />
                    <div className="drop-content">
                        <div className="drop-icon">
                            <UploadIcon size={20} />
                        </div>
                        <p>
                            {isSignedIn
                                ? "Click to upload the file or just drag and drop it"
                                : "Sign in in order to upload your files"}
                        </p>
                        <p className="help">Maximum file size of 10MB.</p>
                        {error && <p className="help" style={{ color: "#dc2626" }}>{error}</p>}
                    </div>
                </div>
            ) : (
                <div className="upload-status">
                    <div className="status-content">
                        <div className="status-icon">
                            {progress === 100 ? (
                                <CheckCircle2 className="check" />
                            ) : (
                                <ImageIcon className="image" />
                            )}
                        </div>
                        <h3>{file.name}</h3>
                        <div className="progress">
                            <div className="bar" style={{ width: `${progress}%` }} />

                            <p className="status-text">
                                {progress < 100 ? "Analysing the floor plan...." : "Redirecting"}
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Upload;
