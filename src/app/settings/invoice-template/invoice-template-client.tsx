
"use client";

import { useEffect, useState } from "react";
import {
  ImagePlus,
  Upload,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

type Props = {
  initialBackgroundUrl: string | null;
  databaseError: boolean;
};

export default function InvoiceTemplateClient({
  initialBackgroundUrl,
  databaseError,
}: Props) {
  const [currentUrl, setCurrentUrl] = useState(initialBackgroundUrl);
  const [previewUrl, setPreviewUrl] = useState(initialBackgroundUrl ?? "");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      if (previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function chooseImage(file: File | undefined) {
    setMessage("");
    setError("");

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Choose a JPG, PNG or WEBP image.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Image must be 10 MB or smaller.");
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function uploadBackground() {
    if (!selectedFile) {
      setError("Choose an image before uploading.");
      return;
    }

    setUploading(true);
    setError("");
    setMessage("");

    try {
      const formData = new FormData();
      formData.append("background", selectedFile);

      const response = await fetch(
        "/api/settings/invoice-letterhead",
        {
          method: "POST",
          body: formData,
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ?? "Upload failed."
        );
      }

      setCurrentUrl(result.backgroundUrl);
      setPreviewUrl(result.backgroundUrl);
      setSelectedFile(null);

      setMessage(
        "Your invoice background has been saved and activated."
      );
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Could not upload the image."
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <main className="invoice-background-settings">

      <div className="invoice-background-heading">
        <div>
          <span className="section-kicker">
            PRINT SETTINGS
          </span>

          <h2>Invoice Background</h2>

          <p>
            Upload the blank A4 letterhead that will sit
            behind your invoice writing.
          </p>
        </div>
      </div>

      {databaseError && (
        <div className="invoice-background-message error">
          <AlertCircle size={17} />
          Could not read the setting from MySQL.
          Run the invoice letterhead SQL migration first.
        </div>
      )}

      {message && (
        <div className="invoice-background-message success">
          <CheckCircle2 size={17} />
          {message}
        </div>
      )}

      {error && (
        <div className="invoice-background-message error">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      <section className="invoice-background-card">

        <div className="invoice-background-card-heading">
          <div>
            <h3>Company letterhead</h3>
            <p>JPG, PNG or WEBP · Maximum 10 MB</p>
          </div>

          <ImagePlus size={22} />
        </div>

        <label className="invoice-background-file-label">
          <Upload size={18} />
          Choose A4 background image

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) =>
              chooseImage(event.target.files?.[0])
            }
          />
        </label>

        {selectedFile && (
          <p className="invoice-background-file-name">
            Selected: {selectedFile.name}
          </p>
        )}

        <div className="invoice-background-preview-area">
          {previewUrl ? (
            <img
              key={previewUrl}
              className="invoice-background-preview"
              src={previewUrl}
              alt="Invoice background preview"
            />
          ) : (
            <div className="invoice-background-empty">
              <ImagePlus size={34} />

              <strong>No background uploaded</strong>

              <span>
                Choose your blank A4 letterhead to preview it here.
              </span>
            </div>
          )}
        </div>

        <div className="invoice-background-actions">
          <span className="invoice-background-status">
            {currentUrl && !selectedFile
              ? "Active background"
              : "Preview only until uploaded"}
          </span>

          <button
            type="button"
            className="button-primary"
            onClick={uploadBackground}
            disabled={!selectedFile || uploading}
          >
            {uploading ? (
              <>
                <RefreshCw size={16} className="spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload size={16} />
                Upload and activate
              </>
            )}
          </button>
        </div>

      </section>

      <p className="invoice-background-note">
        Changing this image only changes the paper background.
        The invoice writing layout will be created separately
        and placed over this image in the same A4 positions.
      </p>

    </main>
  );
}
