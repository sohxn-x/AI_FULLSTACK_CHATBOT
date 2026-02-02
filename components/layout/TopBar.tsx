import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";

export const handleLogout = async () => {
  await signOut(auth);

  // Remove auth cookie
  document.cookie = "token=; Max-Age=0; path=/;";

  // Force redirect
  window.location.href = "/login";
};
