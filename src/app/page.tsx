import HandTracker from "@/components/HandTracker";

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-100 flex flex-col items-center justify-center p-6 sm:p-12">
      <div className="w-full max-w-6xl bg-white p-4 sm:p-6 rounded-[2rem] shadow-2xl border border-gray-200">
        <HandTracker />
      </div>
    </main>
  );
}
