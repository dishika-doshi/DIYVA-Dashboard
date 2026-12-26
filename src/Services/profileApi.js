import { api } from "./adminClient";
import { updateDisplayName } from "./authApi";
import { withAccessToken } from "./authSession";

export const MAX_PHOTO_MB = 5;

/** Resolves with the address of the new picture. */
export async function uploadProfilePhoto(userId, file) {
  const form = new FormData();
  form.append("image_file", file);
  const { data } = await api(`/users/update-user-profile/${userId}`, { method: "POST", body: form });
  if (!data?.profile_image_url) throw new Error("The photo was sent but no picture came back. Please try again.");
  return data.profile_image_url;
}

/** The Auth Service owns the name. Phones and departments live in the app's own store. */
export const saveName = (first, last) => withAccessToken((token) => updateDisplayName(token, `${first} ${last}`.trim()));
export const saveProfile = (userId, changes) => api(`/users/update-user/${userId}`, { method: "PATCH", body: changes });
