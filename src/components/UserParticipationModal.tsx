import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { VehicleCategory } from '../types/cubanUber';
import { CUBA_PROVINCES, VEHICLE_CATEGORIES } from '../data/havanaData';
import { VehicleIllustration } from './VehicleIllustration';
import { Camera, Car, Lock, LogIn, ShieldCheck, User, X } from 'lucide-react';

interface UserParticipationModalProps {
  open: boolean;
  onClose: () => void;
  authEmail: string | null;
  onAuthSuccess: (email: string) => void;
  onSignOut: () => Promise<void>;
  onRegisterPassenger: (data: {
    fullName: string;
    phone: string;
    province: string;
    email?: string;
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
    licenseNumber: string;
    transfermovilCardCup: string;
    vehiclePhotoUrl: string | null;
    lat: number;
    lng: number;
  }) => Promise<void>;
  busy: boolean;
}

export const UserParticipationModal: React.FC<UserParticipationModalProps> = ({
  open,
  onClose,
  authEmail,
  onAuthSuccess,
  onSignOut,
  onRegisterPassenger,
  onRegisterDriver,
  busy,
}) => {
  const [modeTab, setModeTab] = useState<'register' | 'login'>('register');
  const [roleTab, setRoleTab] = useState<'passenger' | 'driver'>('driver');

  // Auth fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Profile fields
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [phone, setPhone] = useState('+53 5 ');
  const [provinceName, setProvinceName] = useState('La Habana');
  const [municipality, setMunicipality] = useState('Centro');
  const [vehicleType, setVehicleType] = useState<VehicleCategory>('moderno');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('P ');
  const [licenseNumber, setLicenseNumber] = useState('LIC-CU-');
  const [transfermovilCard, setTransfermovilCard] = useState('9225 9598 ');
  const [hasAc, setHasAc] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [vehiclePhotoUrl, setVehiclePhotoUrl] = useState<string | null>(null);

  if (!open) return null;

  const provincesList = CUBA_PROVINCES.filter((p) => p.id !== 'all-cuba');

  // Upload real vehicle photo to Supabase Storage bucket `driver-verifications`
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const path = `vehicles/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage
        .from('driver-verifications')
        .upload(path, file, { upsert: true });
      if (!error) {
        const { data } = supabase.storage.from('driver-verifications').getPublicUrl(path);
        setVehiclePhotoUrl(data.publicUrl);
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setAuthError(error.message);
      } else if (data.user?.email) {
        onAuthSuccess(data.user.email);
        onClose();
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setAuthError(null);

    // Optional real Supabase Auth account creation if email & password entered
    if (email.trim() && password.length >= 6) {
      setAuthLoading(true);
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      setAuthLoading(false);
      if (error && !error.message.toLowerCase().includes('already')) {
        setAuthError(error.message);
        return;
      }
      if (data.user?.email) {
        onAuthSuccess(data.user.email);
      }
    }

    const provMeta =
      provincesList.find((p) => p.name === provinceName) || provincesList[0];

    if (roleTab === 'passenger') {
      await onRegisterPassenger({
        fullName: fullName.trim(),
        phone: phone.trim(),
        province: provMeta.name,
        email: email.trim() || undefined,
      });
    } else {
      const jitterLat = provMeta.centerLat + (Math.random() - 0.5) * 0.018;
      const jitterLng = provMeta.centerLng + (Math.random() - 0.5) * 0.018;
      await onRegisterDriver({
        fullName: fullName.trim(),
        nickname: nickname.trim() || 'Verificado',
        phone: phone.trim(),
        province: provMeta.name,
        municipality: `${municipality.trim() || 'Centro'}, ${provMeta.name}`,
        vehicleType,
        vehicleModel: vehicleModel.trim() || 'Auto Particular',
        vehiclePlate: vehiclePlate.trim() || 'P 100 200',
        hasAc,
        licenseNumber: licenseNumber.trim() || 'LIC-CU-9941',
        transfermovilCardCup: transfermovilCard.trim() || '9225 9598 7410 3328',
        vehiclePhotoUrl,
        lat: jitterLat,
        lng: jitterLng,
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[800] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-zinc-950 border border-white/15 p-5 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Cuenta y Verificación en Cuba
            </h3>
            <p className="text-xs text-zinc-400">
              {authEmail ? `Conectado como ${authEmail}` : 'Supabase Auth + Verificación Real'}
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

        {authEmail && (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/30 p-3 flex items-center justify-between text-xs">
            <span className="text-emerald-200 font-medium truncate">Sesión activa: {authEmail}</span>
            <button
              type="button"
              onClick={onSignOut}
              className="px-2.5 py-1 rounded-lg bg-zinc-900 text-zinc-300 hover:text-white font-semibold cursor-pointer"
            >
              Salir
            </button>
          </div>
        )}

        {/* Register vs Login Tabs */}
        <div className="grid grid-cols-2 gap-1 bg-zinc-900 p-1 rounded-2xl border border-white/8">
          <button
            type="button"
            onClick={() => setModeTab('register')}
            className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              modeTab === 'register' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Alta / Verificación
          </button>
          <button
            type="button"
            onClick={() => setModeTab('login')}
            className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              modeTab === 'login' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            Iniciar Sesión
          </button>
        </div>

        {authError && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3 py-2 text-xs text-rose-300">
            {authError}
          </div>
        )}

        {modeTab === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-3">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Correo electrónico</label>
              <input
                type="email"
                required
                placeholder="usuario@nauta.cu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 border border-white/10 px-3 py-2.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Contraseña</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 border border-white/10 px-3 py-2.5 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3.5 rounded-2xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs cursor-pointer"
            >
              {authLoading ? 'Autenticando en Supabase…' : 'Entrar a mi cuenta'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-3">
            {/* Passenger vs Driver */}
            <div className="grid grid-cols-2 gap-1.5 bg-zinc-900/70 p-1 rounded-2xl border border-white/8">
              <button
                type="button"
                onClick={() => setRoleTab('passenger')}
                className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  roleTab === 'passenger'
                    ? 'bg-zinc-800 text-white border border-white/15'
                    : 'text-zinc-400'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                Pasajero
              </button>
              <button
                type="button"
                onClick={() => setRoleTab('driver')}
                className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  roleTab === 'driver'
                    ? 'bg-emerald-400 text-zinc-950'
                    : 'text-zinc-400'
                }`}
              >
                <Car className="w-3.5 h-3.5" />
                Conductor Verificado
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Nombre completo"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                required
                placeholder="Móvil (+53 5...)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
              />
            </div>

            {/* Optional Supabase Auth Email + Password */}
            <div className="grid grid-cols-2 gap-2">
              <input
                type="email"
                placeholder="Email (opcional p/ login)"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
              />
              <div className="relative">
                <Lock className="w-3 h-3 text-zinc-500 absolute left-2.5 top-2.5" />
                <input
                  type="password"
                  placeholder="Clave (mín 6)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl bg-zinc-900 border border-white/10 pl-7 pr-2.5 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={provinceName}
                onChange={(e) => setProvinceName(e.target.value)}
                className="rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
              >
                {provincesList.map((prov) => (
                  <option key={prov.id} value={prov.name}>
                    {prov.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Municipio / Reparto"
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                className="rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
              />
            </div>

            {roleTab === 'driver' && (
              <>
                <div className="grid grid-cols-5 gap-1.5">
                  {VEHICLE_CATEGORIES.map((vc) => (
                    <button
                      key={vc.id}
                      type="button"
                      onClick={() => setVehicleType(vc.id)}
                      className={`p-2 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition ${
                        vehicleType === vc.id
                          ? 'bg-zinc-800 border-white'
                          : 'bg-zinc-900/60 border-white/8 opacity-70'
                      }`}
                    >
                      <VehicleIllustration category={vc.id} className="w-9 h-6" />
                      <span className="text-[9px] font-semibold text-zinc-200 truncate w-full text-center">
                        {vc.name.split(' ')[0]}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Marca y Modelo"
                    value={vehicleModel}
                    onChange={(e) => setVehicleModel(e.target.value)}
                    className="rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Chapa (P 142 890)"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value)}
                    className="rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white font-mono"
                  />
                </div>

                {/* Verification Fields: License + Transfermóvil Card + Photo Upload to Supabase Storage */}
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Nº Licencia Conducción"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    className="rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="Tarjeta CUP Transfermóvil"
                    value={transfermovilCard}
                    onChange={(e) => setTransfermovilCard(e.target.value)}
                    className="rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white font-mono"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 bg-zinc-900/80 border border-white/10 rounded-xl p-2.5">
                  <label className="inline-flex items-center gap-2 text-xs text-zinc-200 font-medium cursor-pointer">
                    <Camera className="w-4 h-4 text-sky-400" />
                    <span>
                      {uploadingPhoto
                        ? 'Subiendo a Supabase Storage…'
                        : vehiclePhotoUrl
                        ? '✅ Foto del vehículo verificada'
                        : 'Subir foto real del vehículo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>

                  <label className="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={hasAc}
                      onChange={(e) => setHasAc(e.target.checked)}
                    />
                    A/C ❄️
                  </label>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={busy || authLoading || uploadingPhoto}
              className="w-full py-3.5 rounded-2xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs transition cursor-pointer"
            >
              {busy || authLoading
                ? 'Guardando verificación…'
                : roleTab === 'driver'
                ? 'Activar Conductor Verificado en el Mapa'
                : 'Guardar Perfil de Pasajero'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
