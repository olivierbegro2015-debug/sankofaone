import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import './password.css';

/** Champ mot de passe avec bouton œil pour afficher / masquer la saisie. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [shown, setShown] = useState(false);
  return <span className="pw-field"><input {...props} type={shown ? 'text' : 'password'} /><button type="button" className="pw-toggle" aria-label={shown ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-pressed={shown} onClick={() => setShown(v => !v)}>{shown ? <EyeOff size={18} /> : <Eye size={18} />}</button></span>;
}
