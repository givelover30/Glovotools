import { useState, useId } from 'react';
import {
  Heart,
  Plus,
  Trash2,
  Download,
  RotateCcw,
  Pencil,
  Check,
  X,
  Calendar,
  ShieldAlert,
  Scissors,
  Stethoscope,
  Pill,
  Sparkles,
  Info
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import { ToolMetricTile, ToolFieldGroup } from '../calculator/ToolWorkspacePrimitives.tsx';
import PrintResultButton from '../common/PrintResultButton.tsx';
import {
  UiButton,
  UiInput,
  UiSelect,
  UiEmptyState,
  UiErrorState,
  UiStatusLabel
} from '../ui/AppPrimitives.tsx';

export type PetRecordType = 'vet' | 'vaccine' | 'flea' | 'medication' | 'grooming' | 'bathing' | 'dental' | 'note';

export interface PetCareRecord {
  id: string;
  type: PetRecordType;
  title: string;
  date: string;
  completed: boolean;
  notes?: string;
}

const INITIAL_RECORDS: PetCareRecord[] = [
  { id: '1', type: 'vet', title: 'Annual Wellness & Rabies Checkup', date: '2026-11-20', completed: false, notes: 'Confirmed with Oakridge Veterinary Clinic.' },
  { id: '2', type: 'vaccine', title: 'DHPP Booster & Bordetella', date: '2026-11-25', completed: true, notes: 'Administered by Dr. Smith.' },
  { id: '3', type: 'flea', title: 'Monthly Flea, Tick & Heartworm Prevention', date: '2026-12-01', completed: false, notes: 'NexGard chewable dose.' },
  { id: '4', type: 'grooming', title: 'Full Coat Grooming & Sanitary Trim', date: '2026-12-05', completed: false, notes: 'At Paws & Claws Salon.' },
  { id: '5', type: 'dental', title: 'Veterinary Dental Cleaning & Polish', date: '2027-01-15', completed: false, notes: 'Requires morning fasting.' }
];

export default function PetCareTrackerCalculator() {
  const { language } = useTranslation();
  const isEs = language === 'es';
  const baseId = useId();

  // Pet Profile State
  const [petName, setPetName] = useState('Max');
  const [species, setSpecies] = useState('Dog');
  const [breed, setBreed] = useState('Golden Retriever');
  const [dob, setDob] = useState('2022-04-15');
  const [weight, setWeight] = useState('28.5');
  const [ownerName, setOwnerName] = useState('Jane Doe');
  const [ownerContact, setOwnerContact] = useState('jane@example.com');
  const [vetClinic, setVetClinic] = useState('Oakridge Animal Hospital');
  const [vetDoctor, setVetDoctor] = useState('Dr. Sarah Jenkins, DVM');
  const [vetPhone, setVetPhone] = useState('(555) 234-5678');

  // Care Records State
  const [records, setRecords] = useState<PetCareRecord[]>(INITIAL_RECORDS);
  const [recordType, setRecordType] = useState<PetRecordType>('vet');
  const [recordTitle, setRecordTitle] = useState('');
  const [recordDate, setRecordDate] = useState(new Date().toISOString().split('T')[0]);
  const [recordNotes, setRecordNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  // Editing State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editType, setEditType] = useState<PetRecordType>('vet');
  const [editNotes, setEditNotes] = useState('');

  const addRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = recordTitle.trim();
    if (!trimmed) {
      setFormError(isEs ? 'Ingresa el título de la actividad o cita.' : 'Please enter a title for the care activity or visit.');
      return;
    }
    setFormError('');
    setRecords((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        type: recordType,
        title: trimmed,
        date: recordDate,
        completed: false,
        notes: recordNotes.trim()
      }
    ]);
    setRecordTitle('');
    setRecordNotes('');
  };

  const startEdit = (rec: PetCareRecord) => {
    setEditingId(rec.id);
    setEditTitle(rec.title);
    setEditDate(rec.date);
    setEditType(rec.type);
    setEditNotes(rec.notes || '');
  };

  const commitEdit = (id: string) => {
    const trimmed = editTitle.trim();
    if (!trimmed) return;
    setRecords((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              title: trimmed,
              date: editDate,
              type: editType,
              notes: editNotes.trim()
            }
          : r
      )
    );
    setEditingId(null);
  };

  const filteredRecords = records.filter((r) => {
    if (filterType === 'all') return true;
    return r.type === filterType;
  });

  const pendingCount = records.filter((r) => !r.completed).length;
  const vetCount = records.filter((r) => r.type === 'vet' && !r.completed).length;
  const vaccineCount = records.filter((r) => r.type === 'vaccine' && !r.completed).length;
  const groomingCount = records.filter((r) => (r.type === 'grooming' || r.type === 'bathing') && !r.completed).length;

  const handleExportJson = () => {
    const payload = {
      petProfile: { petName, species, breed, dob, weight, ownerName, ownerContact, vetClinic, vetDoctor, vetPhone },
      records
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pet_grooming_vet_plan_${petName.toLowerCase().replace(/\s+/g, '_') || 'pet'}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getTypeIcon = (t: PetRecordType) => {
    switch (t) {
      case 'vet':
        return <Stethoscope className="w-4 h-4 text-accent" />;
      case 'vaccine':
        return <ShieldAlert className="w-4 h-4 text-status-warning" />;
      case 'flea':
      case 'medication':
        return <Pill className="w-4 h-4 text-purple-600 dark:text-purple-400" />;
      case 'grooming':
      case 'bathing':
        return <Scissors className="w-4 h-4 text-pink-600 dark:text-pink-400" />;
      case 'dental':
        return <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />;
      default:
        return <Calendar className="w-4 h-4 text-text-tertiary" />;
    }
  };

  const getTypeName = (t: PetRecordType) => {
    if (isEs) {
      switch (t) {
        case 'vet': return 'Cita Veterinaria';
        case 'vaccine': return 'Vacunación';
        case 'flea': return 'Antiparasitario';
        case 'medication': return 'Medicación';
        case 'grooming': return 'Peluquería';
        case 'bathing': return 'Baño y Uñas';
        case 'dental': return 'Limpieza Dental';
        default: return 'Nota / Otro';
      }
    } else {
      switch (t) {
        case 'vet': return 'Vet Appointment';
        case 'vaccine': return 'Vaccination';
        case 'flea': return 'Flea & Tick';
        case 'medication': return 'Medication';
        case 'grooming': return 'Grooming';
        case 'bathing': return 'Bathing & Nails';
        case 'dental': return 'Dental Cleaning';
        default: return 'Note / Other';
      }
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Toolbar */}
      <div className="ui-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-accent-light text-accent flex items-center justify-center shrink-0">
            <Heart className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-text-primary truncate">
              {isEs ? 'Planificador de Cuidado y Veterinaria para Mascotas' : 'Pet Grooming & Veterinary Visit Planner'}
            </h2>
            <p className="text-xs text-text-secondary truncate">
              {isEs ? 'Coordina citas veterinarias, vacunas, peluquería y tratamientos' : 'Coordinate veterinary visits, vaccine reviews, grooming, and care records'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <UiButton variant="secondary" size="sm" onClick={handleExportJson}>
            <Download className="w-3.5 h-3.5" />
            <span>{isEs ? 'Exportar Plan (JSON)' : 'Export Care Plan (JSON)'}</span>
          </UiButton>
          <PrintResultButton size="sm" />
          <UiButton variant="ghost" size="sm" onClick={() => setRecords(INITIAL_RECORDS)}>
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isEs ? 'Restaurar' : 'Reset'}</span>
          </UiButton>
        </div>
      </div>

      {/* Pet Profile Card */}
      <section className="ui-panel p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-border-subtle pb-3">
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4 text-accent" />
            <h3 className="text-sm font-bold text-text-primary">
              {isEs ? 'Perfil de la Mascota e Información de Contacto' : 'Pet Profile & Clinic Information'}
            </h3>
          </div>
          <span className="ui-meta text-xs font-mono bg-surface-secondary px-2.5 py-1 rounded-md">
            {species} • {breed}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <ToolFieldGroup label={isEs ? 'Nombre de la Mascota' : 'Pet Name'} htmlFor={`${baseId}-pname`}>
            <UiInput id={`${baseId}-pname`} value={petName} onChange={(e) => setPetName(e.target.value)} />
          </ToolFieldGroup>

          <ToolFieldGroup label={isEs ? 'Especies' : 'Species'} htmlFor={`${baseId}-species`}>
            <UiInput id={`${baseId}-species`} value={species} onChange={(e) => setSpecies(e.target.value)} />
          </ToolFieldGroup>

          <ToolFieldGroup label={isEs ? 'Raza' : 'Breed'} htmlFor={`${baseId}-breed`}>
            <UiInput id={`${baseId}-breed`} value={breed} onChange={(e) => setBreed(e.target.value)} />
          </ToolFieldGroup>

          <ToolFieldGroup label={isEs ? 'Fecha de Nacimiento' : 'Date of Birth'} htmlFor={`${baseId}-dob`}>
            <UiInput id={`${baseId}-dob`} type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="font-mono" />
          </ToolFieldGroup>

          <ToolFieldGroup label={isEs ? 'Peso Opcional' : 'Optional Weight'} htmlFor={`${baseId}-weight`}>
            <UiInput id={`${baseId}-weight`} value={weight} onChange={(e) => setWeight(e.target.value)} hint="kg / lbs" />
          </ToolFieldGroup>

          <ToolFieldGroup label={isEs ? 'Propietario / Contacto' : 'Owner & Contact'} htmlFor={`${baseId}-owner`}>
            <UiInput id={`${baseId}-owner`} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} hint={ownerContact} />
          </ToolFieldGroup>

          <ToolFieldGroup label={isEs ? 'Clínica Veterinaria' : 'Veterinary Clinic'} htmlFor={`${baseId}-clinic`}>
            <UiInput id={`${baseId}-clinic`} value={vetClinic} onChange={(e) => setVetClinic(e.target.value)} />
          </ToolFieldGroup>

          <ToolFieldGroup label={isEs ? 'Veterinario / Teléfono' : 'Veterinarian & Phone'} htmlFor={`${baseId}-doc`}>
            <UiInput id={`${baseId}-doc`} value={`${vetDoctor} (${vetPhone})`} onChange={(e) => setVetDoctor(e.target.value)} />
          </ToolFieldGroup>
        </div>
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ToolMetricTile
          label={isEs ? 'Tareas Pendientes' : 'Pending Care Tasks'}
          value={String(pendingCount)}
          hint={isEs ? 'actividades y citas' : 'upcoming items'}
          accent
        />
        <ToolMetricTile
          label={isEs ? 'Visitas Veterinarias' : 'Vet Appointments'}
          value={String(vetCount)}
          hint={isEs ? 'pendientes' : 'scheduled'}
        />
        <ToolMetricTile
          label={isEs ? 'Vacunas y Refuerzos' : 'Vaccinations Due'}
          value={String(vaccineCount)}
          hint={isEs ? 'revisiones' : 'review dates'}
        />
        <ToolMetricTile
          label={isEs ? 'Peluquería y Baños' : 'Grooming Sessions'}
          value={String(groomingCount)}
          hint={isEs ? 'programadas' : 'scheduled'}
        />
      </div>

      {/* Medical Disclaimer Notice */}
      <div className="p-3.5 rounded-xl bg-surface-secondary border border-border-subtle flex items-start gap-3 text-xs text-text-secondary">
        <Info className="w-4 h-4 text-accent shrink-0 mt-0.5" />
        <p>
          {isEs
            ? 'Nota de salud: Este planificador organiza citas, vacunas y recordatorios configurados por usted. No genera diagnósticos médicos ni prescribe intervalos de tratamiento; consulte siempre con su veterinario autorizado.'
            : 'Care notice: This planner organizes user-configured appointments, vaccinations, and reminders. It does not generate medical diagnoses or prescribe treatment intervals; all veterinary schedules must be confirmed by your licensed veterinarian.'}
        </p>
      </div>

      {/* Add Record Form & Filter Tabs */}
      <section className="ui-panel p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
          <h3 className="text-sm font-bold text-text-primary">
            {isEs ? 'Programación de Citas y Cuidado' : 'Care Scheduling & Record Manager'}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: isEs ? 'Todos' : 'All' },
              { id: 'vet', label: isEs ? 'Veterinaria' : 'Vet' },
              { id: 'vaccine', label: isEs ? 'Vacunas' : 'Vaccines' },
              { id: 'grooming', label: isEs ? 'Peluquería' : 'Grooming' },
              { id: 'flea', label: isEs ? 'Antiparasitario' : 'Flea/Med' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors cursor-pointer ${
                  filterType === tab.id
                    ? 'bg-accent text-white'
                    : 'bg-surface-secondary text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {formError && <UiErrorState message={formError} />}

        <form onSubmit={addRecord} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pb-5 border-b border-border-subtle">
          <div className="sm:col-span-3">
            <UiSelect
              label={isEs ? 'Tipo de Registro' : 'Record Type'}
              value={recordType}
              onChange={(e) => setRecordType(e.target.value as PetRecordType)}
            >
              <option value="vet">{isEs ? 'Cita Veterinaria' : 'Vet Appointment'}</option>
              <option value="vaccine">{isEs ? 'Vacunación y Refuerzo' : 'Vaccination & Review'}</option>
              <option value="flea">{isEs ? 'Flea & Tick / Antiparasitario' : 'Flea & Tick Treatment'}</option>
              <option value="medication">{isEs ? 'Medicación' : 'Medication'}</option>
              <option value="grooming">{isEs ? 'Cita de Peluquería' : 'Grooming Appointment'}</option>
              <option value="bathing">{isEs ? 'Baño y Corte de Uñas' : 'Bathing & Nail Trimming'}</option>
              <option value="dental">{isEs ? 'Limpieza Dental' : 'Dental Cleaning'}</option>
              <option value="note">{isEs ? 'Nota / Otro' : 'Note / Other'}</option>
            </UiSelect>
          </div>

          <div className="sm:col-span-4">
            <ToolFieldGroup label={isEs ? 'Título o Actividad' : 'Care Activity Title'} htmlFor={`${baseId}-rtitle`}>
              <UiInput
                id={`${baseId}-rtitle`}
                placeholder={isEs ? 'Ej. Revisión anual de oídos' : 'e.g. Annual wellness check'}
                value={recordTitle}
                onChange={(e) => setRecordTitle(e.target.value)}
              />
            </ToolFieldGroup>
          </div>

          <div className="sm:col-span-2">
            <ToolFieldGroup label={isEs ? 'Fecha' : 'Date'} htmlFor={`${baseId}-rdate`}>
              <UiInput
                id={`${baseId}-rdate`}
                type="date"
                value={recordDate}
                onChange={(e) => setRecordDate(e.target.value)}
                className="font-mono"
              />
            </ToolFieldGroup>
          </div>

          <div className="sm:col-span-2">
            <ToolFieldGroup label={isEs ? 'Notas' : 'Notes'} htmlFor={`${baseId}-rnotes`}>
              <UiInput
                id={`${baseId}-rnotes`}
                placeholder={isEs ? 'Clínica, dosis, etc.' : 'Clinic, dosage, etc.'}
                value={recordNotes}
                onChange={(e) => setRecordNotes(e.target.value)}
              />
            </ToolFieldGroup>
          </div>

          <div className="sm:col-span-1">
            <UiButton type="submit" variant="primary" className="w-full" aria-label={isEs ? 'Añadir registro' : 'Add record'}>
              <Plus className="w-4 h-4" />
            </UiButton>
          </div>
        </form>

        {filteredRecords.length === 0 ? (
          <UiEmptyState
            title={isEs ? 'Sin registros de cuidado en esta vista' : 'No care records match this filter'}
            description={
              isEs
                ? 'Agrega un nuevo registro arriba o cambia el filtro de categoría.'
                : 'Add a new record above or switch the category filter.'
            }
          />
        ) : (
          <div className="space-y-2.5">
            {filteredRecords.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-border-subtle bg-surface-secondary/50"
              >
                {editingId === t.id ? (
                  <div className="flex flex-wrap items-center gap-2 w-full">
                    <select
                      aria-label={isEs ? 'Editar tipo' : 'Edit type'}
                      value={editType}
                      onChange={(e) => setEditType(e.target.value as PetRecordType)}
                      className="ui-input py-1.5 text-xs w-36"
                    >
                      <option value="vet">{isEs ? 'Vet' : 'Vet'}</option>
                      <option value="vaccine">{isEs ? 'Vacuna' : 'Vaccine'}</option>
                      <option value="flea">{isEs ? 'Parásito' : 'Flea/Tick'}</option>
                      <option value="medication">{isEs ? 'Med' : 'Medication'}</option>
                      <option value="grooming">{isEs ? 'Peluquería' : 'Grooming'}</option>
                      <option value="bathing">{isEs ? 'Baño' : 'Bathing'}</option>
                      <option value="dental">{isEs ? 'Dental' : 'Dental'}</option>
                      <option value="note">{isEs ? 'Nota' : 'Note'}</option>
                    </select>
                    <input
                      type="text"
                      aria-label={isEs ? 'Editar título' : 'Edit title'}
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="ui-input flex-1 min-w-[140px] py-1.5 text-xs"
                    />
                    <input
                      type="date"
                      aria-label={isEs ? 'Editar fecha' : 'Edit date'}
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="ui-input w-36 py-1.5 text-xs font-mono"
                    />
                    <input
                      type="text"
                      aria-label={isEs ? 'Editar notas' : 'Edit notes'}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder={isEs ? 'Notas' : 'Notes'}
                      className="ui-input w-32 py-1.5 text-xs"
                    />
                    <UiButton variant="primary" size="sm" aria-label={isEs ? 'Confirmar' : 'Confirm'} onClick={() => commitEdit(t.id)}>
                      <Check className="w-3.5 h-3.5" />
                    </UiButton>
                    <UiButton variant="ghost" size="sm" aria-label={isEs ? 'Cancelar' : 'Cancel'} onClick={() => setEditingId(null)}>
                      <X className="w-3.5 h-3.5" />
                    </UiButton>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={t.completed}
                        onChange={(e) =>
                          setRecords((prev) =>
                            prev.map((x) => (x.id === t.id ? { ...x, completed: e.target.checked } : x))
                          )
                        }
                        aria-label={t.title}
                        className="w-4 h-4 accent-accent rounded cursor-pointer shrink-0"
                      />
                      <div className="w-8 h-8 rounded-lg bg-surface-secondary flex items-center justify-center shrink-0">
                        {getTypeIcon(t.type)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`font-semibold text-sm truncate ${t.completed ? 'line-through text-text-secondary' : 'text-text-primary'}`}>
                            {t.title}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-secondary text-text-secondary uppercase tracking-wide">
                            {getTypeName(t.type)}
                          </span>
                        </div>
                        <div className="text-xs text-text-secondary font-mono mt-0.5">
                          {petName} • {isEs ? 'Fecha:' : 'Date:'} {t.date} {t.notes ? `• ${t.notes}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <UiStatusLabel tone={t.completed ? 'success' : 'accent'}>
                        {t.completed ? (isEs ? 'Completado' : 'Completed') : (isEs ? 'Pendiente' : 'Upcoming')}
                      </UiStatusLabel>
                      <button
                        type="button"
                        onClick={() => startEdit(t)}
                        aria-label={isEs ? `Editar ${t.title}` : `Edit ${t.title}`}
                        className="p-1.5 rounded-lg text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecords((prev) => prev.filter((x) => x.id !== t.id))}
                        aria-label={isEs ? `Eliminar ${t.title}` : `Remove ${t.title}`}
                        className="p-1.5 rounded-lg text-text-tertiary hover:text-status-error hover:bg-status-error-bg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
