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

export default function AdminCollections() {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewImage, setPreviewImage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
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
      const snapshot = await getDocs(collection(db, "collections"));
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
    setFormData({ name: "", description: "", image: null });
    setEditingId(null);
    setPreview(null);
    setCurrentImage(null);

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  /* ================= SUBMIT ================= */
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      return alert("Collection name required");
    }

    if (!editingId && !formData.image) {
      return alert("Image is required");
    }

    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      let imageData = currentImage;

      // Upload new image
      if (formData.image) {
        imageData = await uploadToCloudinary(formData.image);

        // Save old image for deletion queue
        if (currentImage?.public_id) {
          await addDoc(collection(db, "deletedImages"), {
            public_id: currentImage.public_id,
            deletedAt: Timestamp.now(),
            type: "collection_update",
          });
        }
      }

      const payload = {
        name: formData.name,
        description: formData.description,
        image: imageData || null,
      };

      if (!editingId) {
        payload.createdAt = Timestamp.now();
      }

      if (editingId) {
        await updateDoc(doc(db, "collections", editingId), payload);
      } else {
        await addDoc(collection(db, "collections"), payload);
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
        await addDoc(collection(db, "deletedImages"), {
          public_id: col.image.public_id,
          deletedAt: Timestamp.now(),
          type: "collection_delete",
        });
      }

      await deleteDoc(doc(db, "collections", col.id));

      setCollections((prev) => prev.filter((c) => c.id !== col.id));

    } catch (err) {
      alert(err.message);
    }
  };

  /* ================= EDIT ================= */
  const handleEdit = (col) => {
    setEditingId(col.id);

    setFormData({
      name: col.name,
      description: col.description || "",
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
          <h1 className="text-2xl font-semibold">Collections</h1>

          <button
            onClick={() => {
              resetForm();
              setIsModalOpen(true);
            }}
            className="bg-black text-white px-5 py-2 rounded-lg"
          >
            + Add Collection
          </button>
        </div>

        {/* TABLE */}
        <div className="bg-white rounded-xl shadow">
          <table className="w-full">
            <tbody>
              {collections.map((col, index) => (
                <tr key={col.id} className="border-t">
                  <td className="p-3">{index + 1}</td>
                  <td className="p-3">{col.name}</td>
                  <td className="p-3">{col.description}</td>

                  <td className="p-3">
                    {col.image?.url && (
                      <img
                        src={col.image.url}
                        className="w-14 h-14 object-cover rounded cursor-pointer"
                        onClick={() => setPreviewImage(col.image.url)}
                        alt=""
                      />
                    )}
                  </td>

                  <td className="p-3 space-x-2">
                    <button onClick={() => handleEdit(col)}>Edit</button>

                    <button
                      onClick={() => handleDelete(col)}
                      className="text-red-600"
                    >
                      Delete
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
          <form onSubmit={handleSubmit} className="bg-white p-6 rounded-xl w-full max-w-md space-y-4">
            <h2 className="text-xl font-semibold">
              {editingId ? "Edit Collection" : "Add Collection"}
            </h2>

            <input
              name="name"
              placeholder="Name"
              value={formData.name}
              onChange={handleChange}
              className="border p-2 w-full"
            />

            <textarea
              name="description"
              placeholder="Description"
              value={formData.description}
              onChange={handleChange}
              className="border p-2 w-full"
            />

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