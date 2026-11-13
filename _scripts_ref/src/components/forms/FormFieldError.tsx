export default function FormFieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <span id={id} className="ffe-error" role="alert">
      {message}
    </span>
  );
}
