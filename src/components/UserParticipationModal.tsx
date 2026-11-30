import React, { useState } from 'react';
import { VehicleCategory } from '../types/cubanUber';
import { CUBA_PROVINCES, VEHICLE_CATEGORIES } from '../data/havanaData';
import { VehicleIllustration } from './VehicleIllustration';
import { Car, User, X } from 'lucide-react';

interface UserParticipationModalProps {
  open: boolean;
  onClose: () => void;
  onRegisterPassenger: (data: {
    fullName: string;
    phone: string;
    province: string;
  }) => Promise<void>;
  onRegisterDriver: (data: {
    fullName: string;
    nickname: string;
    phone: string;
    province: string;
    municipality: string;
    vehicleType: VehicleCategory;
    vehicleModel: string;
    vehiclePlate: string;
    hasAc: boolean;
    lat: number;
    lng: number;
  }) => Promise<void>;
  busy: boolean;
}

export const UserParticipationModal: React.FC<UserParticipationModalProps> = ({
  open,
  onClose,
  onRegisterPassenger,
  onRegisterDriver,
  busy,
}) => {
  const [roleTab, setRoleTab] = useState<'passenger' | 'driver'>('driver');
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [phone, setPhone] = useState('+53 5 ');
  const [provinceName, setProvinceName] = useState('La Habana');
  const [municipality, setMunicipality] = useState('Centro');
  const [vehicleType, setVehicleType] = useState<VehicleCategory>('moderno');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('P ');
  const [hasAc, setHasAc] = useState(true);

  if (!open) return null;

  const provincesList = CUBA_PROVINCES.filter((p) => p.id !== 'all-cuba');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;

    const provMeta =
      provincesList.find((p) => p.name === provinceName) || provincesList[0];

    if (roleTab === 'passenger') {
      await onRegisterPassenger({
        fullName: fullName.trim(),
        phone: phone.trim(),
        province: provMeta.name,
      });
    } else {
      // Slight random offset around province center so multiple new drivers appear distinctly
      const jitterLat = provMeta.centerLat + (Math.random() - 0.5) * 0.018;
      const jitterLng = provMeta.centerLng + (Math.random() - 0.5) * 0.018;
      await onRegisterDriver({
        fullName: fullName.trim(),
        nickname: nickname.trim() || 'Nuevo Conductor',
        phone: phone.trim(),
        province: provMeta.name,
        municipality: `${municipality.trim() || 'Centro'}, ${provMeta.name}`,
        vehicleType,
        vehicleModel: vehicleModel.trim() || 'Auto Particular',
        vehiclePlate: vehiclePlate.trim() || 'P 100 200',
        hasAc,
        lat: jitterLat,
        lng: jitterLng,
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-zinc-950 border border-white/15 p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white">Unirse a La Botera Cuba</h3>
            <p className="text-xs text-zinc-400">
              Participa en tiempo real como Pasajero o Conductor en cualquier provincia
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-900 hover:bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Role Selector */}
        <div className="grid grid-cols-2 gap-1.5 bg-zinc-900 p-1 rounded-2xl border border-white/8">
          <button
            type="button"
            onClick={() => setRoleTab('passenger')}
            className={`py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              roleTab === 'passenger'
                ? 'bg-white text-zinc-950 shadow'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Soy Pasajero
          </button>
          <button
            type="button"
            onClick={() => setRoleTab('driver')}
            className={`py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              roleTab === 'driver'
                ? 'bg-white text-zinc-950 shadow'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Car className="w-3.5 h-3.5" />
            Soy Conductor (Uber)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Nombre completo</label>
              <input
                type="text"
                required
                placeholder="Ej. Roberto Díaz"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-white/30"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Móvil (+53)</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-white/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Provincia de Cuba</label>
              <select
                value={provinceName}
                onChange={(e) => setProvinceName(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
              >
                {provincesList.map((prov) => (
                  <option key={prov.id} value={prov.name}>
                    {prov.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Municipio / Zona</label>
              <input
                type="text"
                placeholder="Ej. Vedado, Varadero, Centro..."
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-white/30"
              />
            </div>
          </div>

          {roleTab === 'driver' && (
            <>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1.5">Tipo de vehículo</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {VEHICLE_CATEGORIES.map((vc) => (
                    <button
                      key={vc.id}
                      type="button"
                      onClick={() => setVehicleType(vc.id)}
                      className={`p-2 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition ${
                        vehicleType === vc.id
                          ? 'bg-zinc-800 border-white'
                          : 'bg-zinc-900/60 border-white/8 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <VehicleIllustration category={vc.id} className="w-9 h-6" />
                      <span className="text-[9px] font-semibold text-zinc-200 truncate w-full text-center">
                        {vc.name.split(' ')[0]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Modelo del vehículo</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Peugeot 301 / Chevy 57"
                    value={vehicleModel}
                    onChange={(e) => setVehicleModel(e.target.value)}
                    className="w-full rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Chapa / Matrícula</label>
                  <input
                    type="text"
                    required
                    placeholder="P 142 890"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value)}
                    className="w-full rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Apodo opcional (ej. El Rápido)"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className="rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
                />
                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer px-2">
                  <input
                    type="checkbox"
                    checked={hasAc}
                    onChange={(e) => setHasAc(e.target.checked)}
                    className="rounded"
                  />
                  Tiene Aire A/C ❄️
                </label>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3.5 rounded-2xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs transition cursor-pointer mt-2"
          >
            {busy
              ? 'Registrando en vivo…'
              : roleTab === 'driver'
              ? 'Salir al mapa de Cuba como Conductor'
              : 'Activar mi perfil de Pasajero'}
          </button>
        </form>
      </div>
    </div>
  );
};
