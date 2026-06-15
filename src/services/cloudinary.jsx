const CLOUD_NAME = "dlhlrsdow";
const UPLOAD_PRESET = "paaigam_collections";

export const uploadToCloudinary = async (file) => {
  const data = new FormData();
  data.append("file", file);
  data.append("upload_preset", UPLOAD_PRESET);
  data.append("folder", "paaigam/collections");

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    { method: "POST", body: data }
  );

  const result = await res.json();

  if (!res.ok) {
    throw new Error(result.error?.message || "Upload failed");
  }

  return {
    url: result.secure_url,
    public_id: result.public_id,
  };
};