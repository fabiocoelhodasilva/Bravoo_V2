import HeaderInterno from "@/components/ui/HeaderInterno";
import MeuProgressoDashboard from "@/components/meuprogresso/MeuProgressoDashboard";

export default function MeuProgressoPage() {
  return (
    <div className="min-h-screen bg-black text-white">
      <HeaderInterno />
      <MeuProgressoDashboard />
    </div>
  );
}
