import { createContext, useContext, useState, useEffect, useCallback } from "react";

// Firebase imports
import { initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";

// Your config
const firebaseConfig = {
  apiKey: "AIzaSyC0fRFyYXo-KD2mjep-4rI_3VoJhvsW8PY",
  authDomain: "paaigam-setup.firebaseapp.com",
  projectId: "paaigam-setup",
  storageBucket: "paaigam-setup.firebasestorage.app",
  messagingSenderId: "737229869059",
  appId: "1:737229869059:web:5e4d015a1231c838ebfe36",
  measurementId: "G-FYZWSSH657"
};

// Init Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(true);

  // Global State
  const [products, setProducts] = useState([]);
  const [collections, setCollections] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  // 🔐 1. Firebase Auth Listener (Replaces /check-auth)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setIsAuthenticated(!!user);
      setLoadingAuth(false);
    });

    return () => unsubscribe();
  }, []);

  // 📦 2. Fetch Collections (Firestore)
  const fetchCollections = useCallback(async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "collections"));
      const data = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setCollections(data);
    } catch (err) {
      console.error("Collections fetch failed", err);
    }
  }, []);

  // 🛍️ 3. Fetch Products (Firestore with optional filters)
  const fetchProducts = useCallback(async (params = {}) => {
    try {
      setLoadingData(true);

      let q = collection(db, "products");

      // Example filter support
      if (params.category) {
        q = query(q, where("category", "==", params.category));
      }

      const querySnapshot = await getDocs(q);

      const data = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      setProducts(data);
    } catch (err) {
      console.error("Products fetch failed", err);
    } finally {
      setLoadingData(false);
    }
  }, []);

  // 🚀 Initial Load
  useEffect(() => {
    if (isAuthenticated) {
      fetchCollections();
      fetchProducts();
    }
  }, [isAuthenticated, fetchCollections, fetchProducts]);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        loadingAuth,
        products,
        collections,
        loadingData,
        fetchCollections,
        fetchProducts,
        setIsAuthenticated
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);