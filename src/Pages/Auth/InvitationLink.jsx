// Opened from an invitation email. Keeps the token until the invited person has signed in
// (or signed up), then the organization access page picks it up.
import { useState } from "react";
import { Navigate } from "react-router-dom";
import { getAccessToken, saveInvitation } from "../../Services/authSession";
import { takeTokenFromUrl } from "../../Components/Auth/authRules";

export default function InvitationLink() {
  const [target] = useState(() => {
    const token = takeTokenFromUrl();
    if (token) saveInvitation(token);
    return getAccessToken() ? "/auth/continue?step=invitation" : "/auth/signin";
  });
  return <Navigate to={target} replace />;
}
