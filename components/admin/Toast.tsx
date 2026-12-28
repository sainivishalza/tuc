/** The result of the last action, kept in view wherever the page is scrolled to. */
export default function Toast({ message }: { message: string | null }) {
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
      {message && <p className="pointer-events-auto max-w-xl rounded-xl bg-gray-900 px-4 py-3 text-sm text-white shadow-lg">{message}</p>}
    </div>
  );
}
