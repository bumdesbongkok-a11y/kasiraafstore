
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyAwhVYDqdy37btNSaR7uBXiCvqBNPHMS74",
    authDomain: "kasir-aaf-store.firebaseapp.com",
    projectId: "kasir-aaf-store",
    storageBucket: "kasir-aaf-store.firebasestorage.app",
    messagingSenderId: "63745287237",
    appId: "1:63745287237:web:6767ddd4f2ba03c6c16f2c"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
