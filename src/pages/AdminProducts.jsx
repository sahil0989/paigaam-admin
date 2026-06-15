import { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import { MdEditSquare, MdDelete } from "react-icons/md";

// Firebase
import {
  getFirestore,
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  Timestamp
} from "firebase/firestore";

import { uploadToCloudinary } from "../services/cloudinary";

const db = getFirestore();

export default function AdminProducts() {
  const [products, setProducts] = useState([]);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [previewImage, setPreviewImage] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [existingImages, setExistingImages] = useState([]);
  const [newImages, setNewImages] = useState([]);
  const [removedImages, setRemovedImages] = useState([]);

  const [formData, setFormData] = useState({
    name: "",
    collection: "",
    originalPrice: "",
    discountedPrice: "",
    description: "",
    status: "draft",
  });

  /* ================= FETCH ================= */
  const fetchProducts = async () => {
    setLoading(true);

    const snapshot = await getDocs(collection(db, "products"));

    const data = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    setProducts(data);
    setLoading(false);
  };

  const fetchCollections = async () => {
    const snapshot = await getDocs(collection(db, "collections"));
    const data = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    setCollections(data);
  };

  useEffect(() => {
    fetchCollections();
    fetchProducts();
  }, []);

  /* ================= HANDLERS ================= */
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const removeExistingImage = (img) => {
    // add to removed list
    if (img.public_id) {
      setRemovedImages(prev => [...prev, img]);
    }

    // remove from UI
    setExistingImages(prev =>
      prev.filter(i => i.public_id !== img.public_id)
    );
  };

  const resetForm = () => {
    setFormData({
      name: "",
      collection: "",
      originalPrice: "",
      discountedPrice: "",
      description: "",
      status: "draft",
    });

    setExistingImages([]);
    setNewImages([]);
    setRemovedImages([]);
    setEditingId(null);
  };

  /* ================= SUBMIT ================= */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);

    try {
      // ✅ Upload new images
      const uploadedImages = await Promise.all(
        newImages.map(img => uploadToCloudinary(img))
      );

      // ✅ Save removed images to deletion queue
      if (removedImages.length > 0) {
        await Promise.all(
          removedImages.map(img =>
            addDoc(collection(db, "deletedImages"), {
              public_id: img.public_id,
              deletedAt: Timestamp.now(),
              type: editingId ? "product_update" : "product_delete"
            })
          )
        );
      }

      // ✅ Final payload
      const payload = {
        ...formData,
        images: [...existingImages, ...uploadedImages],
        updatedAt: Timestamp.now()
      };

      if (!editingId) {
        payload.createdAt = Timestamp.now();
      }

      if (editingId) {
        await updateDoc(doc(db, "products", editingId), payload);
      } else {
        await addDoc(collection(db, "products"), payload);
      }

      // ✅ Reset EVERYTHING
      setRemovedImages([]);
      setIsModalOpen(false);
      resetForm();
      fetchProducts();

    } catch (err) {
      console.error("Save failed:", err);
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ================= EDIT ================= */
  const handleEdit = (product) => {
    setEditingId(product.id);

    setFormData({
      name: product.name || "",
      collection: product.collection || "",
      originalPrice: product.originalPrice || "",
      discountedPrice: product.discountedPrice || "",
      description: product.description || "",
      status: product.status || "draft",
    });

    setExistingImages(product.images || []);
    setNewImages([]);
    setIsModalOpen(true);
  };

  /* ================= DELETE ================= */
  const handleDelete = async (product) => {
    if (!window.confirm("Delete this product?")) return;

    try {
      // queue all images for deletion
      product.images?.forEach(async (img) => {
        if (img.public_id) {
          await addDoc(collection(db, "deletedImages"), {
            public_id: img.public_id,
            deletedAt: Timestamp.now(),
            type: "product_delete"
          });
        }
      });

      await deleteDoc(doc(db, "products", product.id));
      fetchProducts();

    } catch (err) {
      alert(err.message);
    }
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
          <h1 className="text-2xl font-semibold">Products</h1>

          <button
            onClick={() => {
              resetForm();
              setIsModalOpen(true);
            }}
            className="bg-black text-white px-5 py-2 rounded-lg"
          >
            + Add Product
          </button>
        </div>

        {/* TABLE */}
        <div className="bg-white rounded-xl shadow overflow-x-auto">
          <table className="w-full text-sm">
            <tbody>
              {products.map((p, index) => (
                <tr key={p.id} className="border-t">

                  <td className="px-4 py-3">{index + 1}</td>
                  <td className="px-4 py-3">{p.name}</td>

                  <td className="px-4 py-3">
                    ₹{p.discountedPrice || p.originalPrice}
                  </td>

                  <td className="px-4 py-3">{p.status}</td>

                  <td className="px-4 py-3 flex gap-2">
                    {p.images?.map((img, i) => (
                      <img
                        key={i}
                        src={img.url}
                        className="w-12 h-12 object-cover cursor-pointer"
                        onClick={() => setPreviewImage(img.url)}
                        alt=""
                      />
                    ))}
                  </td>

                  <td className="px-4 py-3">
                    <button onClick={() => handleEdit(p)}>
                      <MdEditSquare size={20} />
                    </button>

                    <button onClick={() => handleDelete(p)}>
                      <MdDelete size={20} />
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
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <form
            onSubmit={handleSubmit}
            className="bg-white p-6 rounded-xl w-full max-w-2xl space-y-4"
          >
            <h2 className="text-xl font-semibold">
              {editingId ? "Update Product" : "Add Product"}
            </h2>

            <input
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Product Name"
              className="border p-2 w-full rounded"
              required
            />

            <select
              name="collection"
              value={formData.collection}
              onChange={handleChange}
              className="border p-2 w-full rounded"
            >
              <option value="">Select Collection</option>
              {collections.map(c => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <input
                name="originalPrice"
                value={formData.originalPrice}
                onChange={handleChange}
                placeholder="Original Price"
                className="border p-2 w-full rounded"
              />
              <input
                name="discountedPrice"
                value={formData.discountedPrice}
                onChange={handleChange}
                placeholder="Discount Price"
                className="border p-2 w-full rounded"
              />
            </div>

            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Description"
              className="border p-2 w-full rounded"
            />

            {/* Upload */}
            <input
              type="file"
              multiple
              onChange={(e) => {
                const files = Array.from(e.target.files);
                setNewImages(prev => [...prev, ...files]);
              }}
            />

            {/* Existing Images */}
            <div className="flex gap-2 flex-wrap">
              {existingImages.map((img, i) => (
                <div key={i} className="relative">
                  <img
                    src={img.url}
                    className="w-16 h-16 object-cover rounded"
                    alt=""
                  />
                  <button
                    type="button"
                    onClick={() => removeExistingImage(img)}
                    className="absolute top-0 right-0 bg-red-500 text-white text-xs px-1 rounded"
                  >
                    X
                  </button>
                </div>
              ))}
            </div>

            {/* New Images Preview */}
            <div className="flex gap-2 flex-wrap">
              {newImages.map((file, i) => (
                <img
                  key={i}
                  src={URL.createObjectURL(file)}
                  className="w-16 h-16 object-cover rounded"
                  alt=""
                />
              ))}
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 border rounded"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-black text-white px-4 py-2 rounded"
              >
                {isSubmitting ? "Saving..." : editingId ? "Update" : "Create"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PREVIEW */}
      {previewImage && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center" onClick={() => setPreviewImage(null)}>
          <img src={previewImage} className="max-h-[90vh]" alt="" />
        </div>
      )}
    </>
  );
}