// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getDatabase } from "firebase/database";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyC_gXIQMrYBG9DXGgwwyPS3oG0h7ZVf4X4",
  authDomain: "moving-services-chat.firebaseapp.com",
  databaseURL: "https://moving-services-chat-default-rtdb.firebaseio.com",
  projectId: "moving-services-chat",
  storageBucket: "moving-services-chat.firebasestorage.app",
  messagingSenderId: "594438738236",
  appId: "1:594438738236:web:fa1dd4de1a422c5b8f0e39",
  measurementId: "G-WSWYDB9CJ1",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

if (typeof window !== "undefined") {
  isSupported()
    .then((supported) => {
      if (supported) getAnalytics(app);
    })
    .catch(() => {});
}

export const db = getDatabase(app);