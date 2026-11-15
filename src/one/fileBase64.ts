// Browser helper: read a chosen file as base64 (without the "data:…;base64," prefix).
export const readFileBase64 = (file: File, failMessage = 'Lecture du fichier impossible.') => new Promise<string>((ok, ko) => {
  const r = new FileReader();
  r.onerror = () => ko(new Error(failMessage));
  r.onload = () => ok(String(r.result).split(',')[1] ?? '');
  r.readAsDataURL(file);
});
