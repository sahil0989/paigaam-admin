import { useEffect, useRef, useState } from "react";
import Navbar from "../components/Navbar";

// Firebase
import {
  getFirestore,
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  Timestamp,
  doc
} from "firebase/firestore";

import { uploadToCloudinary } from "../services/cloudinary";

const db = getFirestore();

export default function AdminHeaderSlider() {
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [currentImage, setCurrentImage] = useState(null);

  const fileInputRef = useRef(null);

  /* ================= FETCH ================= */
  const fetchSlides = async () => {
    try {
      const snapshot = await getDocs(collection(db, "headerSlides"));

      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      setSlides(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSlides();
  }, []);

  /* ================= IMAGE ================= */
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setImage(file);
    setPreview(URL.createObjectURL(file));
  };

  const resetForm = () => {
    setImage(null);
    setPreview(null);
    setCurrentImage(null);
    setEditingId(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  /* ================= SUBMIT ================= */
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!image && !editingId) {
      alert("Please select an image");
      return;
    }

    setIsSubmitting(true);

    try {
      let imageData = currentImage;

      // STEP 1: upload to Cloudinary
      if (image) {
        imageData = await uploadToCloudinary(image);
        console.log("Uploaded:", imageData); // ✅ debug
        // Save old image for deletion queue
        if (currentImage?.public_id) {
          await addDoc(collection(db, "deletedImages"), {
            public_id: currentImage.public_id,
            deletedAt: Timestamp.now(),
            type: "Slider_update",
          });
        }
      }

      // STEP 2: save to Firestore
      const payload = {
        image: imageData,
        active: true,
        updatedAt: Timestamp.now(),
      };

      if (!editingId) {
        payload.createdAt = Timestamp.now();
      }

      console.log("Saving to Firestore:", payload); // ✅ debug

      if (editingId) {
        await updateDoc(doc(db, "headerSlides", editingId), payload);
      } else {
        await addDoc(collection(db, "headerSlides"), payload);
      }

      resetForm();
      setIsModalOpen(false);
      fetchSlides();

    } catch (err) {
      console.error("FULL ERROR:", err);
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ================= EDIT ================= */
  const handleEdit = (slide) => {
    setEditingId(slide.id);
    setCurrentImage(slide.image);
    setPreview(null);
    setImage(null);
    setIsModalOpen(true);
  };

  /* ================= DELETE ================= */
  const handleDelete = async (slide) => {
    if (!window.confirm("Delete this header image?")) return;

    try {
      setDeletingId(slide.id);

      // save for background deletion
      if (slide.image?.public_id) {
        await addDoc(collection(db, "deletedImages"), {
          public_id: slide.image.public_id,
          deletedAt: Timestamp.now(),
          type: "header_delete",
        });
      }

      // delete firestore doc
      await deleteDoc(doc(db, "headerSlides", slide.id));

      setSlides(prev => prev.filter(s => s.id !== slide.id));

    } catch (err) {
      console.error(err);
      alert(err.message);
    } finally {
      setDeletingId(null);
    }
  };

  /* ================= TOGGLE ================= */
  const toggleStatus = async (slide) => {
    try {
      await updateDoc(doc(db, "headerSlides", slide.id), {
        active: !slide.active
      });

      setSlides(prev =>
        prev.map(s =>
          s.id === slide.id ? { ...s, active: !s.active } : s
        )
      );
    } catch (err) {
      console.error(err);
    }
  };

  /* ================= UI ================= */
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">Loading…</div>;
  }

  return (
    <>
      <Navbar />

      <div className="p-6 bg-gray-50 min-h-screen space-y-6">
        <div className="flex justify-between">
          <h1 className="text-2xl font-semibold">Header Slider</h1>

          <button
            onClick={() => {
              resetForm();
              setIsModalOpen(true);
            }}
            className="bg-black text-white px-5 py-2 rounded-lg"
          >
            + Add Image
          </button>
        </div>

        {/* TABLE */}
        <div className="bg-white rounded-2xl shadow overflow-x-auto">
          <table className="w-full text-sm">
            <tbody>
              {slides.map((slide, index) => (
                <tr key={slide.id} className="border-t">
                  <td className="px-4 py-4">{index + 1}</td>

                  <td className="px-4 py-4">
                    {slide.image?.url && (
                      <img
                        src={slide.image.url}
                        onClick={() => setPreviewImage(slide.image.url)}
                        className="w-32 h-16 object-cover rounded cursor-pointer"
                        alt=""
                      />
                    )}
                  </td>

                  <td className="px-4 py-4">
                    <button
                      onClick={() => toggleStatus(slide)}
                      className={`px-3 py-1 rounded-full text-xs ${slide.active
                        ? "bg-green-100 text-green-700"
                        : "bg-gray-200 text-gray-600"
                        }`}
                    >
                      {slide.active ? "Live" : "Draft"}
                    </button>
                  </td>

                  <td className="px-4 py-4">
                    <button onClick={() => handleEdit(slide)}>Edit</button>

                    <button
                      onClick={() => handleDelete(slide)}
                      className="text-red-600 ml-2"
                    >
                      {deletingId === slide.id ? "Deleting..." : "Delete"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center">
          <form onSubmit={handleSubmit} className="bg-white p-6 rounded-xl w-full max-w-xl space-y-4">
            <h2 className="text-xl font-semibold">
              {editingId ? "Update Image" : "Upload Image"}
            </h2>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              disabled={isSubmitting}
              onChange={handleImageChange}
            />

            {currentImage?.url && !preview && (
              <img src={currentImage.url} className="w-full h-40 object-cover rounded" alt="" />
            )}

            {preview && (
              <img src={preview} className="w-full h-40 object-cover rounded" alt="" />
            )}

            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setIsModalOpen(false)}>
                Cancel
              </button>

              <button type="submit" disabled={isSubmitting} className="bg-black text-white px-5 py-2 rounded-lg">
                {isSubmitting ? "Uploading..." : editingId ? "Update" : "Upload"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PREVIEW */}
      {previewImage && (
        <div
          className="fixed inset-0 bg-black/70 flex items-center justify-center"
          onClick={() => setPreviewImage(null)}
        >
          <img src={previewImage} className="max-h-[90vh] rounded" alt="" />
        </div>
      )}
    </>
  );
}