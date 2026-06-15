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
  doc,
  Timestamp,
} from "firebase/firestore";
import { uploadToCloudinary } from "../services/cloudinary";

const db = getFirestore();

export default function InfosysImages() {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewImage, setPreviewImage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    image: null,
  });

  const [editingId, setEditingId] = useState(null);
  const [preview, setPreview] = useState(null);
  const [currentImage, setCurrentImage] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fileInputRef = useRef(null);

  /* ================= FETCH ================= */
  const fetchCollections = async () => {
    try {
      const snapshot = await getDocs(collection(db, "infoGallery"));
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setCollections(data);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCollections();
  }, []);

  /* ================= HANDLERS ================= */
  // eslint-disable-next-line
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setFormData({ ...formData, image: file });
    setPreview(URL.createObjectURL(file));
  };

  const resetForm = () => {
    setFormData({ image: null });
    setEditingId(null);
    setPreview(null);
    setCurrentImage(null);

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  /* ================= SUBMIT ================= */
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      let imageData = currentImage;

      // Upload new image
      if (formData.image) {
        imageData = await uploadToCloudinary(formData.image);

        // Save old image for deletion queue
        if (currentImage?.public_id) {
          await addDoc(collection(db, "deletedImagesInfo"), {
            public_id: currentImage.public_id,
            deletedAt: Timestamp.now(),
            type: "collection_update",
          });
        }
      }

      const payload = {
        image: imageData || null,
      };

      if (!editingId) {
        payload.createdAt = Timestamp.now();
      }

      if (editingId) {
        await updateDoc(doc(db, "infoGallery", editingId), payload);
      } else {
        await addDoc(collection(db, "infoGallery"), payload);
      }

      resetForm();
      setIsModalOpen(false);
      fetchCollections();

    } catch (err) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ================= DELETE ================= */
  const handleDelete = async (col) => {
    if (!window.confirm("Delete this collection?")) return;

    try {
      // Save public_id for later cleanup
      if (col.image?.public_id) {
        await addDoc(collection(db, "deletedImagesInfo"), {
          public_id: col.image.public_id,
          deletedAt: Timestamp.now(),
          type: "collection_delete",
        });
      }

      await deleteDoc(doc(db, "infoGallery", col.id));

      setCollections((prev) => prev.filter((c) => c.id !== col.id));

    } catch (err) {
      alert(err.message);
    }
  };

  /* ================= EDIT ================= */
  const handleEdit = (col) => {
    setEditingId(col.id);

    setFormData({
      image: null,
    });

    setCurrentImage(col.image || null);
    setPreview(null);
    setIsModalOpen(true);

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  /* ================= UI ================= */
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  return (
    <>
      <Navbar />

      <div className="p-6 bg-gray-50 min-h-screen space-y-6">
        <div className="flex justify-between">
          <h1 className="text-2xl font-semibold">Gallery Info</h1>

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
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6"> 
            {collections.map((col, index) => ( 
                <div key={col.id} className="bg-white rounded-2xl shadow hover:shadow-xl transition overflow-hidden" > 
                    {/* IMAGE */} 
                        <div className="relative group border-b border-black"> 
                            {col.image?.url ? ( 
                                    <img src={col.image.url} alt={col.name} onClick={() => setPreviewImage(col.image.url)} className="w-full h-44 object-cover cursor-pointer group-hover:scale-105 transition duration-300" /> 
                                ) : ( 
                                    <div className="w-full h-64 bg-gray-200 flex items-center justify-center"> No Image </div> )} 
                            {/* INDEX BADGE */} 
                            <div className="absolute top-3 left-3 bg-black/70 text-white text-sm px-3 py-1 rounded-full"> 
                                #{index + 1} 
                            </div> 
                        </div> 
                    {/* CONTENT */} 
                    <div className="p-4 space-y-3">
                    {/* ACTIONS */} 
                    <div className="flex items-center gap-3"> 
                        <button onClick={() => handleEdit(col)} className="flex-1 bg-black text-white py-2 rounded-lg hover:bg-gray-800 transition text-xs" > 
                            Edit 
                        </button> 
                        <button onClick={() => handleDelete(col)} className="flex-1 border border-red-500 text-red-500 py-2 rounded-lg hover:bg-red-50 transition text-xs" > 
                            Delete 
                        </button> 
                    </div> 
                </div> 
            </div> ))} 
        </div>
      </div>

      {/* MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center">
          <form onSubmit={handleSubmit} className="bg-white p-6 rounded-xl w-full max-w-md space-y-4">
            <h2 className="text-xl font-semibold">
              {editingId ? "Edit Image" : "Add Image"}
            </h2>

            <input ref={fileInputRef} type="file" onChange={handleImageChange} />

            {currentImage?.url && !preview && (
              <img src={currentImage.url} className="h-24" alt="" />
            )}

            {preview && <img src={preview} className="h-24" alt="" />}

            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setIsModalOpen(false)}>
                Cancel
              </button>

              <button type="submit" disabled={isSubmitting} className="bg-black text-white px-4 py-2 rounded">
                {isSubmitting ? "Saving..." : editingId ? "Update" : "Create"}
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
          <img src={previewImage} className="max-h-[90vh]" alt="" />
        </div>
      )}
    </>
  );
}