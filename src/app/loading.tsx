export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <div className="bone h-12 w-2/3 max-w-md rounded-xl" />
      <div className="bone mt-4 h-4 w-full max-w-sm rounded-md" style={{ ["--i" as string]: 1 }} />
      <div className="bone mt-10 h-40 w-full rounded-2xl" style={{ ["--i" as string]: 2 }} />
    </div>
  );
}
