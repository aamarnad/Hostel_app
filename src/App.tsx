import React, { useState, useEffect, useCallback } from 'react';
import { 
  LayoutDashboard, Users, Bed, Plus, Search, Phone, Calendar, 
  MapPin, CreditCard, ChevronRight, ArrowLeft, CheckCircle2, 
  AlertCircle, X, Edit, Trash2, History, FileText, Activity, Settings, HeartPulse, FileDown, Download, MessageCircle, BellRing,
  UserPlus, Inbox, Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Tenant, Stats, Room, Payment } from './types';

const HOSTEL_CONFIG = {
  name: 'Sri Sai Balaji Girls Hostel',
  shortName: 'Sri Sai Balaji',
  subtitle: 'Girls Hostel',
  address: '123 Premium Street, Knowledge Park, City - 500001',
  phone: '+91 98765 43210',
  email: 'contact@srisaibalajihostel.com',
};

type ToastType = 'success' | 'error' | 'info';
interface Toast { id: number; message: string; type: ToastType; }
interface ConfirmState { open: boolean; title: string; message: string; onConfirm: () => void; }

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [view, setView] = useState<'dashboard' | 'rooms' | 'tenants' | 'add' | 'tenant_details' | 'manage_rooms' | 'reports' | 'alerts'>('dashboard');
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // Forms
  const [formData, setFormData] = useState<Partial<Tenant>>({
    name: '', phone: '', emergency_contact: '', blood_group: '',
    joining_date: new Date().toISOString().split('T')[0],
    address: '', id_proof: '', room_number: '1', bed_number: 1,
    monthly_rent: 5000, total_rent: 5000, notes: ''
  });

  const [paymentForm, setPaymentForm] = useState({
    amount: 0, date: new Date().toISOString().split('T')[0], method: 'cash', notes: '', rent_month: new Date().toISOString().slice(0, 7)
  });
  const [editingPaymentId, setEditingPaymentId] = useState<number | null>(null);

  // Toast notifications
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastIdRef = React.useRef(0);
  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = ++toastIdRef.current;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  // Confirmation dialog
  const [confirmDialog, setConfirmDialog] = useState<ConfirmState>({ open: false, title: '', message: '', onConfirm: () => {} });
  const showConfirm = useCallback((title: string, message: string, onConfirm: () => void) => {
    setConfirmDialog({ open: true, title, message, onConfirm });
  }, []);
  const closeConfirm = useCallback(() => {
    setConfirmDialog(prev => ({ ...prev, open: false }));
  }, []);

  // Loading/submitting state
  const [submitting, setSubmitting] = useState(false);

  const formatMonth = (val?: string) => {
    if (!val) return '';
    const [year, month] = val.split('-');
    const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1);
    return date.toLocaleString('default', { month: 'short', year: 'numeric' });
  };

  const [roomForm, setRoomForm] = useState({ room_number: '', capacity: 4 });

  const fetchData = async () => {
    try {
      const [tenantsRes, statsRes, roomsRes] = await Promise.all([
        fetch('/api/tenants'),
        fetch('/api/stats'),
        fetch('/api/rooms')
      ]);
      setTenants(await tenantsRes.json());
      setStats(await statsRes.json());
      setRooms(await roomsRes.json());
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPayments = async (tenantId: number) => {
    try {
      const res = await fetch(`/api/tenants/${tenantId}/payments`);
      setPayments(await res.json());
    } catch (error) {
      console.error('Error fetching payments:', error);
    }
  };

  useEffect(() => {
    fetchData();
    const timer = setTimeout(() => setShowSplash(false), 2500);
    return () => clearTimeout(timer);
  }, []);

  const handleAddTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const isEdit = !!formData.id;
    const url = isEdit ? `/api/tenants/${formData.id}` : '/api/tenants';
    const method = isEdit ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        await fetchData();
        if (isEdit) {
          const updated = await fetch('/api/tenants').then(r => r.json());
          setSelectedTenant(updated.find((t: Tenant) => t.id === formData.id));
          setView('tenant_details');
        } else {
          setView('dashboard');
        }
        resetTenantForm();
        showToast(isEdit ? 'Tenant updated successfully' : 'Tenant registered successfully', 'success');
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to save tenant', 'error');
      }
    } catch (error) {
      showToast('Error saving tenant', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const resetTenantForm = () => {
    setFormData({
      name: '', phone: '', emergency_contact: '', blood_group: '',
      joining_date: new Date().toISOString().split('T')[0],
      address: '', id_proof: '', room_number: rooms[0]?.room_number || '1', bed_number: 1,
      monthly_rent: 5000, total_rent: 5000, notes: ''
    });
  };

  const generateMonthlyRent = () => {
    showConfirm(
      'Generate Monthly Rent',
      'This will add the monthly rent to the pending balance of ALL active tenants. Proceed?',
      async () => {
        setSubmitting(true);
        try {
          const res = await fetch('/api/admin/generate-rent', { method: 'POST' });
          if (res.ok) {
            showToast('Monthly rent generated successfully!', 'success');
            fetchData();
          }
        } catch (e) {
          showToast('Error generating rent', 'error');
        } finally {
          setSubmitting(false);
        }
      }
    );
  };

  const sendWhatsApp = (tenant: Tenant) => {
    const pending = tenant.total_rent - tenant.paid_rent;
    const text = `Hi ${tenant.name}, this is a gentle reminder from ${HOSTEL_CONFIG.name}. Your rent balance of Rs. ${pending} is currently pending. Please clear it at your earliest convenience. Thank you!`;
    window.open(`https://wa.me/91${tenant.phone}?text=${encodeURIComponent(text)}`, '_blank');
  };

  const downloadReceipt = (tenant: Tenant, payment: Payment) => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    const tableStartY = 94;

    doc.setFillColor(225, 29, 72);
    doc.rect(0, 0, pageWidth, 46, 'F');
    doc.setDrawColor(251, 113, 133);
    doc.setLineWidth(0.35);
    doc.line(14, 45, pageWidth - 14, 45);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.setFont("helvetica", "bold");
    doc.text(HOSTEL_CONFIG.name.toUpperCase(), 14, 19);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text('Rent payment receipt', pageWidth - 14, 19, { align: 'right' });
    doc.setFontSize(9);
    doc.text(HOSTEL_CONFIG.address, 14, 28);
    doc.text(`Phone: ${HOSTEL_CONFIG.phone} | Email: ${HOSTEL_CONFIG.email}`, 14, 34);
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("RECEIPT", pageWidth - 14, 30, { align: "right" });

    doc.setTextColor(24, 24, 27);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("Receipt No:", pageWidth - 52, 58);
    doc.setFont("helvetica", "normal");
    doc.text(`REC-${payment.id.toString().padStart(4, '0')}`, pageWidth - 14, 58, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.text("Payment date:", pageWidth - 52, 65);
    doc.setFont("helvetica", "normal");
    doc.text(payment.date, pageWidth - 14, 65, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.text("Rent period:", pageWidth - 52, 72);
    doc.setFont("helvetica", "normal");
    doc.text(payment.rent_month ? formatMonth(payment.rent_month) : '—', pageWidth - 14, 72, { align: "right" });

    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(225, 29, 72);
    doc.text("Billed To:", 14, 58);
    doc.setTextColor(24, 24, 27);
    doc.setFontSize(12);
    doc.text(tenant.name, 14, 66);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(113, 113, 122);
    doc.text(`Tenant ID: T-${tenant.id.toString().padStart(4, '0')}`, 14, 72);
    doc.text(`Room ${tenant.room_number}, Bed ${tenant.bed_number}`, 14, 78);
    doc.text(`Phone: ${tenant.phone}`, 14, 84);

    const totalDue = Math.max(0, tenant.total_rent - tenant.paid_rent);
    const isFullyPaid = totalDue <= 0;

    let nextDueDateStr = "N/A";
    if (payment.rent_month) {
      const [year, month] = payment.rent_month.split('-');
      let nextMonth = parseInt(month, 10) + 1;
      let nextYear = parseInt(year, 10);
      if (nextMonth > 12) {
        nextMonth = 1;
        nextYear++;
      }
      const nextMonthName = new Date(nextYear, nextMonth - 1).toLocaleString('default', { month: 'short', year: 'numeric' });
      nextDueDateStr = `5th ${nextMonthName}`;
    }

    autoTable(doc, {
      startY: tableStartY,
      head: [['Description', 'Monthly rent', 'Amount paid', 'Balance due', 'Status']],
      body: [
        [
          `Rent — ${payment.rent_month ? formatMonth(payment.rent_month) : 'current period'}`,
          `Rs. ${tenant.monthly_rent.toLocaleString()}`,
          `Rs. ${payment.amount.toLocaleString()}`,
          `Rs. ${totalDue.toLocaleString()}`,
          isFullyPaid ? 'Paid' : 'Due'
        ],
        ...(payment.notes ? [[`Note: ${payment.notes}`, '', '', '', '']] : [])
      ],
      theme: 'grid',
      headStyles: { fillColor: [225, 29, 72], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 5 },
      columnStyles: {
        0: { cellWidth: 'auto' },
        1: { cellWidth: 30, halign: 'right' },
        2: { cellWidth: 30, halign: 'right', fontStyle: 'bold' },
        3: { cellWidth: 28, halign: 'right' },
        4: { cellWidth: 24, halign: 'center', fontStyle: 'bold', textColor: isFullyPaid ? [16, 185, 129] : [225, 29, 72] }
      },
    });

    const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? tableStartY + 40;

    doc.setFontSize(9);
    doc.setTextColor(113, 113, 122);
    doc.setFont("helvetica", "normal");
    doc.text(`Next rent due: ${nextDueDateStr}`, 14, finalY + 12);
    doc.text(`Payment method: ${payment.method.toUpperCase()}`, 14, finalY + 18);

    doc.setFillColor(250, 250, 250);
    doc.setDrawColor(228, 228, 231);
    doc.rect(pageWidth - 82, finalY + 8, 68, 22, 'FD');
    doc.setFontSize(10);
    doc.setTextColor(113, 113, 122);
    doc.setFont("helvetica", "bold");
    doc.text("Amount received:", pageWidth - 77, finalY + 18);
    doc.setFontSize(14);
    doc.setTextColor(16, 185, 129);
    doc.text(`Rs. ${payment.amount.toLocaleString()}`, pageWidth - 16, finalY + 21, { align: "right" });

    if (isFullyPaid) {
      doc.setFontSize(56);
      doc.setTextColor(16, 185, 129);
      // @ts-expect-error jsPDF GState optional
      if (typeof doc.GState !== 'undefined') {
        // @ts-expect-error jsPDF GState
        doc.setGState(new doc.GState({ opacity: 0.12 }));
      } else {
        doc.setTextColor(230, 250, 240);
      }
      doc.setFont("helvetica", "bold");
      doc.text("PAID", pageWidth / 2, finalY + 58, { align: "center", angle: -18 });
      // @ts-expect-error jsPDF GState optional
      if (typeof doc.GState !== 'undefined') doc.setGState(new doc.GState({ opacity: 1 }));
    }

    doc.setFont("times", "italic");
    doc.setFontSize(15);
    doc.setTextColor(24, 24, 27);
    doc.text(HOSTEL_CONFIG.shortName + ' Hostel', pageWidth - 14, finalY + 52, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text("Authorized signatory", pageWidth - 14, finalY + 58, { align: "right" });

    doc.setFontSize(7);
    doc.setTextColor(161, 161, 170);
    doc.setFont("helvetica", "normal");
    doc.text(`Generated on ${new Date().toLocaleString()}`, pageWidth / 2, 272, { align: "center" });
    doc.setFont("helvetica", "italic");
    doc.text("This is a computer-generated receipt and does not require a physical signature.", pageWidth / 2, 278, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.text(`Thank you for choosing ${HOSTEL_CONFIG.name}!`, pageWidth / 2, 284, { align: "center" });

    doc.save(`Receipt_${tenant.name.replace(/\s+/g, '_')}_${payment.date}.pdf`);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentForm.amount <= 0) { showToast('Enter a valid amount', 'error'); return; }
    if (submitting) return;
    setSubmitting(true);
    
    try {
      const url = editingPaymentId 
        ? `/api/payments/${editingPaymentId}`
        : `/api/tenants/${selectedTenant!.id}/payments`;
        
      const res = await fetch(url, {
        method: editingPaymentId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(paymentForm)
      });
      if (!res.ok) throw new Error((await res.json()).error);
      
      await fetchData();
      await fetchPayments(selectedTenant!.id);
      setShowPaymentModal(false);
      setEditingPaymentId(null);
      setPaymentForm({ amount: 0, date: new Date().toISOString().split('T')[0], method: 'cash', notes: '', rent_month: new Date().toISOString().slice(0, 7) });
      
      const updated = await fetch('/api/tenants').then(r => r.json());
      setSelectedTenant(updated.find((t: Tenant) => t.id === selectedTenant!.id));
      showToast(editingPaymentId ? 'Payment updated' : 'Payment recorded', 'success');
    } catch (error: any) {
      showToast(error.message || 'Payment failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditPayment = (payment: Payment) => {
    setEditingPaymentId(payment.id);
    setPaymentForm({
      amount: payment.amount,
      date: payment.date,
      method: payment.method,
      notes: payment.notes || '',
      rent_month: payment.rent_month || new Date().toISOString().slice(0, 7)
    });
    setShowPaymentModal(true);
  };

  const handleDeletePayment = (paymentId: number) => {
    showConfirm('Delete Payment', 'Are you sure you want to delete this payment? This will adjust the tenant\'s balance.', async () => {
      setSubmitting(true);
      try {
        const res = await fetch(`/api/payments/${paymentId}`, { method: 'DELETE' });
        if (!res.ok) throw new Error((await res.json()).error);
        await fetchData();
        await fetchPayments(selectedTenant!.id);
        
        const updated = await fetch('/api/tenants').then(r => r.json());
        setSelectedTenant(updated.find((t: Tenant) => t.id === selectedTenant!.id));
        showToast('Payment deleted', 'success');
      } catch (error: any) {
        showToast(error.message || 'Delete failed', 'error');
      } finally {
        setSubmitting(false);
      }
    });
  };

  const handleCheckout = (id: number) => {
    showConfirm('Checkout Tenant', 'Are you sure you want to checkout this tenant? They will be removed from the room.', async () => {
      setSubmitting(true);
      try {
        await fetch(`/api/tenants/${id}`, { method: 'DELETE' });
        await fetchData();
        setView('tenants');
        showToast('Tenant checked out', 'success');
      } catch (error) {
        showToast('Error checking out tenant', 'error');
      } finally {
        setSubmitting(false);
      }
    });
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(roomForm)
      });
      if (!res.ok) throw new Error((await res.json()).error);
      await fetchData();
      setRoomForm({ room_number: '', capacity: 4 });
      showToast('Room added successfully', 'success');
    } catch (error: any) {
      showToast(error.message || 'Failed to add room', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRoom = (id: number) => {
    showConfirm('Delete Room', 'Are you sure you want to delete this room? This cannot be undone.', async () => {
      setSubmitting(true);
      try {
        const res = await fetch(`/api/rooms/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error((await res.json()).error);
        await fetchData();
        showToast('Room deleted', 'success');
      } catch (error: any) {
        showToast(error.message || 'Error deleting room', 'error');
      } finally {
        setSubmitting(false);
      }
    });
  };

  if (showSplash) {
    return (
      <div className="min-h-screen bg-zinc-900 flex flex-col items-center justify-center relative overflow-hidden font-sans">
        <motion.div 
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1, ease: "easeOut" }}
          className="z-10 text-center"
        >
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.8 }}
          >
            <h1 className="text-4xl font-extrabold tracking-tight text-white mb-2">Sri Sai Balaji</h1>
            <p className="text-rose-400 text-sm font-semibold uppercase tracking-widest">Girls Hostel</p>
          </motion.div>
        </motion.div>
        
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.5 }}
          transition={{ delay: 0.5, duration: 1.5 }}
          className="absolute inset-0 z-0 pointer-events-none"
        >
          <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-rose-500/20 rounded-full blur-3xl mix-blend-screen" />
          <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-pink-500/20 rounded-full blur-3xl mix-blend-screen" />
        </motion.div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-rose-600"></div>
      </div>
    );
  }

  const activeTenants = tenants.filter(t => t.status === 'active');
  const filteredTenants = activeTenants.filter(t => 
    t.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    t.phone.includes(searchQuery) ||
    t.room_number.toString().includes(searchQuery)
  );

  const monthlyRevenue = activeTenants.reduce((sum, t) => sum + (t.monthly_rent || 0), 0);
  const totalPending = activeTenants.reduce((sum, t) => sum + Math.max(0, t.total_rent - t.paid_rent), 0);

  const exportToExcel = () => {
    const data = activeTenants.map(t => ({
      Name: t.name,
      Phone: t.phone,
      Room: t.room_number,
      Bed: t.bed_number,
      'Monthly Rent': t.monthly_rent,
      'Total Billed': t.total_rent,
      'Paid Amount': t.paid_rent,
      'Pending Balance': t.total_rent - t.paid_rent,
      Status: t.paid_rent >= t.total_rent ? 'Paid' : 'Pending'
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Payments");
    XLSX.writeFile(wb, "Hostel_Payments.xlsx");
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.text("Hostel Payments Report", 14, 15);
    
    const tableData = activeTenants.map(t => [
      t.name,
      t.room_number,
      t.monthly_rent.toString(),
      t.total_rent.toString(),
      t.paid_rent.toString(),
      (t.total_rent - t.paid_rent).toString(),
      t.paid_rent >= t.total_rent ? 'Paid' : 'Pending'
    ]);

    autoTable(doc, {
      head: [['Name', 'Room', 'Monthly', 'Billed', 'Paid', 'Pending', 'Status']],
      body: tableData,
      startY: 20,
      styles: { fontSize: 9 },
    });

    doc.save("Hostel_Payments.pdf");
  };

  // Calculate available beds for the form
  const selectedRoomData = rooms.find(r => r.room_number.toString() === formData.room_number?.toString());
  const capacity = selectedRoomData ? selectedRoomData.capacity : 4;
  const occupiedBeds = activeTenants
    .filter(t => t.room_number.toString() === formData.room_number?.toString() && t.id !== formData.id)
    .map(t => t.bed_number);
  const availableBeds = Array.from({ length: capacity }, (_, i) => i + 1)
    .filter(bed => !occupiedBeds.includes(bed));

  return (
    <div className="max-w-md mx-auto min-h-screen bg-[#F8F9FA] pb-28 relative overflow-x-hidden font-sans selection:bg-rose-100 selection:text-rose-900">
      {/* Header */}
      <header className="bg-[#F8F9FA]/80 backdrop-blur-xl sticky top-0 z-40 px-6 pt-12 pb-4">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-zinc-900">Sri Sai Balaji</h1>
            <p className="text-zinc-500 text-[10px] font-semibold uppercase tracking-wider mt-0.5">Girls Hostel</p>
          </div>
          <div className="bg-white p-2.5 rounded-2xl shadow-sm border border-zinc-100 text-rose-600">
            <Bed className="w-4 h-4" />
          </div>
        </div>
      </header>

      <main className="px-4 pt-6 relative z-10">
        <AnimatePresence mode="wait">
          {view === 'dashboard' && (
            <motion.div key="dashboard" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-6">
              <div className="bg-gradient-to-br from-rose-600 via-rose-700 to-pink-800 text-white p-6 rounded-[2rem] shadow-xl shadow-rose-200/50 relative overflow-hidden">
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <p className="text-rose-200 text-xs font-medium mb-1 uppercase tracking-wider">Total Pending Rent</p>
                      <h3 className="text-3xl font-extrabold tracking-tight">₹{totalPending.toLocaleString()}</h3>
                    </div>
                    <div className="bg-white/20 p-2 rounded-2xl backdrop-blur-md">
                      <AlertCircle className="w-5 h-5 text-white" />
                    </div>
                  </div>
                  <button onClick={() => setView('alerts')} className="bg-white/10 hover:bg-white/20 transition-colors border border-white/20 text-white px-4 py-2.5 rounded-2xl text-xs font-semibold flex items-center gap-2 backdrop-blur-md w-full justify-center">
                    View Defaulters <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="absolute -right-8 -bottom-8 opacity-10">
                  <CreditCard className="w-48 h-48" />
                </div>
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-3xl -mr-10 -mt-10"></div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-5 rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-zinc-100/60">
                  <div className="bg-blue-50 w-10 h-10 rounded-2xl flex items-center justify-center mb-3">
                    <Users className="w-5 h-5 text-blue-600" />
                  </div>
                  <p className="text-zinc-400 text-[10px] font-bold uppercase tracking-wider mb-1">Occupancy</p>
                  <p className="text-xl font-extrabold text-zinc-900">{stats?.occupancy}<span className="text-sm text-zinc-400 font-semibold">/{stats?.totalBeds}</span></p>
                </div>
                <div className="bg-white p-5 rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-zinc-100/60">
                  <div className="bg-emerald-50 w-10 h-10 rounded-2xl flex items-center justify-center mb-3">
                    <CreditCard className="w-5 h-5 text-emerald-600" />
                  </div>
                  <p className="text-zinc-400 text-[10px] font-bold uppercase tracking-wider mb-1">Monthly Rev.</p>
                  <p className="text-xl font-extrabold text-zinc-900">₹{monthlyRevenue.toLocaleString()}</p>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-zinc-900 font-extrabold text-base px-1">Quick Actions</h4>
                <div className="grid grid-cols-4 gap-3">
                  <button onClick={() => { resetTenantForm(); setView('add'); }} className="flex flex-col items-center justify-center bg-white py-3 rounded-3xl border border-zinc-100/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] active:scale-95 transition-transform">
                    <div className="bg-rose-50 p-3 rounded-2xl mb-2"><Plus className="w-4 h-4 text-rose-600" /></div>
                    <span className="text-[10px] font-bold text-zinc-600">Add</span>
                  </button>
                  <button onClick={() => setView('rooms')} className="flex flex-col items-center justify-center bg-white py-3 rounded-3xl border border-zinc-100/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] active:scale-95 transition-transform">
                    <div className="bg-amber-50 p-3 rounded-2xl mb-2"><Bed className="w-4 h-4 text-amber-600" /></div>
                    <span className="text-[10px] font-bold text-zinc-600">Rooms</span>
                  </button>
                  <button onClick={() => setView('manage_rooms')} className="flex flex-col items-center justify-center bg-white py-3 rounded-3xl border border-zinc-100/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] active:scale-95 transition-transform">
                    <div className="bg-zinc-50 p-3 rounded-2xl mb-2"><Settings className="w-4 h-4 text-zinc-600" /></div>
                    <span className="text-[10px] font-bold text-zinc-600">Manage</span>
                  </button>
                  <button onClick={() => setView('reports')} className="flex flex-col items-center justify-center bg-white py-3 rounded-3xl border border-zinc-100/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] active:scale-95 transition-transform">
                    <div className="bg-emerald-50 p-3 rounded-2xl mb-2"><FileDown className="w-4 h-4 text-emerald-600" /></div>
                    <span className="text-[10px] font-bold text-zinc-600">Reports</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {view === 'rooms' && (
            <motion.div key="rooms" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <button onClick={() => setView('dashboard')} className="p-2 bg-white rounded-full shadow-sm"><ArrowLeft className="w-5 h-5" /></button>
                  <h2 className="text-xl font-bold">Room Map</h2>
                </div>
                <button onClick={() => setView('manage_rooms')} className="text-rose-600 text-sm font-bold">Edit Rooms</button>
              </div>
              <p className="text-xs text-zinc-500 mb-4 px-1">Tap on any room to view bed availability and tenant details.</p>

              <div className="grid grid-cols-3 gap-3">
                {rooms.map(room => {
                  const roomTenants = activeTenants.filter(t => t.room_number.toString() === room.room_number.toString());
                  const occupancy = roomTenants.length;
                  const isFull = occupancy >= room.capacity;
                  const colorClass = isFull
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : occupancy > 0
                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                    : 'bg-white border-zinc-100 text-zinc-400';
                  return (
                    <button
                      key={room.id}
                      onClick={() => setSelectedRoom(room)}
                      className={`aspect-square rounded-3xl flex flex-col items-center justify-center border-2 transition-all active:scale-95 ${colorClass}`}
                    >
                      <span className="text-[10px] font-bold uppercase opacity-60">Room</span>
                      <span className="text-xl font-bold">{room.room_number}</span>
                      <span className="text-[10px] mt-1 font-medium">{occupancy}/{room.capacity} Filled</span>
                      <div className="flex flex-wrap justify-center gap-0.5 mt-1 px-2">
                        {Array.from({ length: room.capacity }).map((_, idx) => (
                          <div key={idx} className={`w-1.5 h-1.5 rounded-full ${idx < occupancy ? 'bg-current' : 'bg-zinc-200'}`} />
                        ))}
                      </div>
                    </button>
                  );
                })}
                {rooms.length === 0 && (
                  <div className="col-span-3 py-16 text-center">
                    <Bed className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
                    <p className="text-zinc-500 font-medium">No rooms configured</p>
                    <p className="text-zinc-400 text-xs mt-1">Add rooms from the Manage Rooms section</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {view === 'manage_rooms' && (
            <motion.div key="manage_rooms" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
              <div className="flex items-center gap-3 mb-6">
                <button onClick={() => setView('dashboard')} className="p-2 bg-white rounded-full shadow-sm"><ArrowLeft className="w-5 h-5" /></button>
                <h2 className="text-xl font-bold">Manage Rooms</h2>
              </div>

              <form onSubmit={handleAddRoom} className="bg-white p-4 rounded-2xl border border-zinc-100 shadow-sm flex gap-2 items-end">
                <div className="flex-1">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Room No.</label>
                  <input required type="text" className="w-full bg-zinc-50 border-none rounded-xl py-2 px-3 focus:ring-2 focus:ring-rose-500" value={roomForm.room_number} onChange={e => setRoomForm({...roomForm, room_number: e.target.value})} />
                </div>
                <div className="w-20">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Beds</label>
                  <input required type="number" min="1" className="w-full bg-zinc-50 border-none rounded-xl py-2 px-3 focus:ring-2 focus:ring-rose-500" value={roomForm.capacity} onChange={e => setRoomForm({...roomForm, capacity: parseInt(e.target.value)})} />
                </div>
                <button type="submit" disabled={submitting} className="bg-rose-600 text-white p-2.5 rounded-xl shadow-sm disabled:opacity-50">
                  {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
                </button>
              </form>

              <div className="space-y-2">
                {rooms.map(room => (
                  <div key={room.id} className="bg-white p-4 rounded-2xl border border-zinc-100 shadow-sm flex justify-between items-center">
                    <div>
                      <h4 className="font-bold text-zinc-900">Room {room.room_number}</h4>
                      <p className="text-xs text-zinc-500">{room.capacity} Beds Capacity</p>
                    </div>
                    <button onClick={() => handleDeleteRoom(room.id)} className="p-2 text-rose-500 bg-rose-50 rounded-full"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {view === 'tenants' && (
            <motion.div key="tenants" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
              <div className="flex items-center gap-3 mb-4">
                <button onClick={() => setView('dashboard')} className="p-2 bg-white rounded-full shadow-sm"><ArrowLeft className="w-5 h-5" /></button>
                <h2 className="text-xl font-bold">Tenants</h2>
              </div>

              <div className="relative mb-6">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 w-5 h-5" />
                <input type="text" placeholder="Search by name, phone, or room..." className="w-full bg-white border border-zinc-200 rounded-2xl py-3 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-rose-500 transition-all" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
              </div>

              <div className="space-y-3">
                {filteredTenants.map(tenant => (
                  <div key={tenant.id} onClick={() => { setSelectedTenant(tenant); fetchPayments(tenant.id); setView('tenant_details'); }} className="bg-white p-4 rounded-3xl border border-zinc-100 shadow-sm active:scale-[0.98] transition-transform cursor-pointer">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h4 className="font-bold text-zinc-900 text-base">{tenant.name}</h4>
                        <p className="text-zinc-500 text-xs flex items-center gap-1 mt-1"><Bed className="w-3 h-3" /> Room {tenant.room_number}, Bed {tenant.bed_number}</p>
                      </div>
                      <div className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${tenant.paid_rent >= tenant.total_rent ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                        {tenant.paid_rent >= tenant.total_rent ? 'Paid' : 'Due'}
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-zinc-500 mt-3">
                      <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {tenant.phone}</span>
                      <span className="flex items-center gap-1"><CreditCard className="w-3 h-3" /> ₹{tenant.paid_rent}/{tenant.total_rent}</span>
                    </div>
                  </div>
                ))}
                {filteredTenants.length === 0 && (
                  <div className="py-16 text-center">
                    {searchQuery ? (
                      <>
                        <Search className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
                        <p className="text-zinc-500 font-medium">No results for "{searchQuery}"</p>
                        <p className="text-zinc-400 text-xs mt-1">Try a different name, phone, or room number</p>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
                        <p className="text-zinc-500 font-medium">No tenants registered yet</p>
                        <p className="text-zinc-400 text-xs mt-1">Tap the + button to add your first tenant</p>
                      </>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {view === 'tenant_details' && selectedTenant && (
            <motion.div key="tenant_details" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <button onClick={() => setView('tenants')} className="p-2 bg-white rounded-full shadow-sm"><ArrowLeft className="w-5 h-5" /></button>
                  <h2 className="text-xl font-bold">Tenant Profile</h2>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => { setFormData(selectedTenant); setView('add'); }} className="px-3 py-1.5 bg-rose-50 text-rose-600 rounded-full text-xs font-bold flex items-center gap-1"><Edit className="w-3 h-3" /> Edit / Move</button>
                  <button onClick={() => handleCheckout(selectedTenant.id)} className="p-2 bg-rose-50 text-rose-600 rounded-full"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-zinc-100 shadow-sm space-y-4">
                <div>
                  <h3 className="text-2xl font-bold text-zinc-900">{selectedTenant.name}</h3>
                  <p className="text-rose-600 font-medium flex items-center gap-1 text-sm mt-1"><Bed className="w-4 h-4" /> Room {selectedTenant.room_number} • Bed {selectedTenant.bed_number}</p>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-zinc-100">
                  <div>
                    <p className="text-[10px] font-bold text-zinc-400 uppercase">Phone</p>
                    <p className="text-sm font-medium text-zinc-700 flex items-center gap-1"><Phone className="w-3 h-3" /> {selectedTenant.phone}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-zinc-400 uppercase">Joined</p>
                    <p className="text-sm font-medium text-zinc-700 flex items-center gap-1"><Calendar className="w-3 h-3" /> {selectedTenant.joining_date}</p>
                  </div>
                  {selectedTenant.emergency_contact && (
                    <div>
                      <p className="text-[10px] font-bold text-zinc-400 uppercase">Emergency</p>
                      <p className="text-sm font-medium text-zinc-700 flex items-center gap-1"><Activity className="w-3 h-3 text-rose-500" /> {selectedTenant.emergency_contact}</p>
                    </div>
                  )}
                  {selectedTenant.blood_group && (
                    <div>
                      <p className="text-[10px] font-bold text-zinc-400 uppercase">Blood Group</p>
                      <p className="text-sm font-medium text-zinc-700 flex items-center gap-1"><HeartPulse className="w-3 h-3 text-rose-500" /> {selectedTenant.blood_group}</p>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-zinc-100">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase mb-1">Address</p>
                  <p className="text-sm text-zinc-600 flex items-start gap-1"><MapPin className="w-4 h-4 shrink-0 mt-0.5" /> {selectedTenant.address}</p>
                </div>
                
                {selectedTenant.notes && (
                  <div className="pt-4 border-t border-zinc-100">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase mb-1">Notes</p>
                    <p className="text-sm text-zinc-600 flex items-start gap-1"><FileText className="w-4 h-4 shrink-0 mt-0.5" /> {selectedTenant.notes}</p>
                  </div>
                )}
              </div>

              <div className="bg-rose-900 text-white p-5 rounded-3xl shadow-lg">
                <div className="flex justify-between items-end mb-4">
                  <div>
                    <p className="text-rose-200 text-xs font-medium mb-1">Rent Progress</p>
                    <p className="text-2xl font-bold">₹{selectedTenant.paid_rent} <span className="text-sm text-rose-300 font-normal">/ ₹{selectedTenant.total_rent}</span></p>
                  </div>
                  <button onClick={() => setShowPaymentModal(true)} className="bg-white text-rose-900 px-4 py-2 rounded-xl text-sm font-bold shadow-sm active:scale-95 transition-transform">
                    Add Payment
                  </button>
                </div>
                <div className="w-full bg-rose-950 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-400 h-full transition-all duration-500" style={{ width: `${Math.min((selectedTenant.paid_rent / selectedTenant.total_rent) * 100, 100)}%` }} />
                </div>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-zinc-100 shadow-sm">
                <h4 className="font-bold text-zinc-900 mb-4 flex items-center gap-2"><History className="w-4 h-4" /> Payment History</h4>
                {payments.length === 0 ? (
                  <div className="text-center py-8">
                    <Inbox className="w-10 h-10 text-zinc-300 mx-auto mb-2" />
                    <p className="text-sm text-zinc-500">No payments recorded yet</p>
                    <p className="text-xs text-zinc-400 mt-1">Tap "Add Payment" above to record one</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {payments.map(payment => (
                      <div key={payment.id} className="flex justify-between items-center p-3 bg-zinc-50 rounded-xl">
                        <div>
                          <p className="font-bold text-zinc-900 text-sm">₹{payment.amount}</p>
                          <p className="text-[10px] text-zinc-500 uppercase">{payment.method} • {payment.date} {payment.rent_month && <span className="text-rose-600 font-bold ml-1">• For {formatMonth(payment.rent_month)}</span>}</p>
                          {payment.notes && <p className="text-[10px] text-zinc-400 mt-1">{payment.notes}</p>}
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={() => handleEditPayment(payment)} className="p-2 bg-zinc-100 text-zinc-600 rounded-full active:scale-95 transition-transform">
                            <Edit className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDeletePayment(payment.id)} className="p-2 bg-rose-50 text-rose-600 rounded-full active:scale-95 transition-transform">
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button onClick={() => downloadReceipt(selectedTenant, payment)} className="p-2 bg-emerald-50 text-emerald-600 rounded-full active:scale-95 transition-transform">
                            <Download className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {view === 'reports' && (
            <motion.div key="reports" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
              <div className="flex items-center gap-3 mb-6">
                <button onClick={() => setView('dashboard')} className="p-2 bg-white rounded-full shadow-sm"><ArrowLeft className="w-5 h-5" /></button>
                <h2 className="text-xl font-bold">Monthly Reports</h2>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-6">
                <button onClick={exportToExcel} className="bg-emerald-600 text-white p-4 rounded-2xl shadow-sm flex flex-col items-center gap-2 active:scale-95 transition-transform">
                  <FileDown className="w-8 h-8" />
                  <span className="font-bold text-sm">Export Excel</span>
                </button>
                <button onClick={exportToPDF} className="bg-rose-600 text-white p-4 rounded-2xl shadow-sm flex flex-col items-center gap-2 active:scale-95 transition-transform">
                  <Download className="w-8 h-8" />
                  <span className="font-bold text-sm">Export PDF</span>
                </button>
              </div>

              <div className="bg-white rounded-3xl border border-zinc-100 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-zinc-100 bg-zinc-50 flex justify-between items-center">
                  <h3 className="font-bold text-zinc-900">Payment Summary</h3>
                  <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-1 rounded-full">₹{totalPending.toLocaleString()} Pending</span>
                </div>
                <div className="divide-y divide-zinc-100">
                  {activeTenants.map(tenant => {
                    const pending = tenant.total_rent - tenant.paid_rent;
                    return (
                      <div key={tenant.id} className="p-4 flex justify-between items-center">
                        <div>
                          <p className="font-bold text-zinc-900 text-sm">{tenant.name}</p>
                          <p className="text-xs text-zinc-500">Room {tenant.room_number}</p>
                        </div>
                        <div className="text-right">
                          <p className={`font-bold text-sm ${pending > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {pending > 0 ? `₹${pending} Pending` : 'Fully Paid'}
                          </p>
                          <p className="text-[10px] text-zinc-500">Billed: ₹{tenant.total_rent} | Paid: ₹{tenant.paid_rent}</p>
                        </div>
                      </div>
                    );
                  })}
                  {activeTenants.length === 0 && (
                    <div className="p-8 text-center text-zinc-500 text-sm">No active tenants found.</div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {view === 'alerts' && (
            <motion.div key="alerts" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
              <div className="flex items-center gap-3 mb-2">
                <button onClick={() => setView('dashboard')} className="p-2 bg-white rounded-full shadow-sm"><ArrowLeft className="w-5 h-5" /></button>
                <h2 className="text-2xl font-bold">Alerts & Actions</h2>
              </div>

              <div className="bg-rose-600 text-white p-6 rounded-3xl shadow-lg">
                <h3 className="text-base font-bold mb-2 flex items-center gap-2"><Calendar className="w-5 h-5" /> Monthly Billing</h3>
                <p className="text-rose-100 text-xs mb-4">Automatically add the monthly rent to the pending balance of all active tenants.</p>
                <button onClick={generateMonthlyRent} disabled={submitting} className="w-full bg-white text-rose-900 py-3 rounded-xl font-bold active:scale-95 transition-transform flex justify-center items-center gap-2 text-sm disabled:opacity-50">
                  {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />} Generate Rent for this Month
                </button>
              </div>

              <div className="bg-white rounded-3xl border border-zinc-100 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-zinc-100 bg-zinc-50 flex justify-between items-center">
                  <h3 className="font-bold text-zinc-900 text-base flex items-center gap-2"><BellRing className="w-5 h-5 text-rose-500" /> Overdue Rent</h3>
                </div>
                <div className="divide-y divide-zinc-100">
                  {activeTenants.filter(t => t.total_rent - t.paid_rent > 0).map(tenant => {
                    const pending = tenant.total_rent - tenant.paid_rent;
                    return (
                      <div key={tenant.id} className="p-5 flex justify-between items-center">
                        <div>
                          <p className="font-bold text-zinc-900 text-sm">{tenant.name}</p>
                          <p className="text-xs text-zinc-500">Room {tenant.room_number} • Bed {tenant.bed_number}</p>
                          <p className="text-rose-600 font-bold text-xs mt-1">₹{pending} Due</p>
                        </div>
                        <button onClick={() => sendWhatsApp(tenant)} className="bg-emerald-50 text-emerald-600 p-3 rounded-full active:scale-95 transition-transform">
                          <MessageCircle className="w-5 h-5" />
                        </button>
                      </div>
                    );
                  })}
                  {activeTenants.filter(t => t.total_rent - t.paid_rent > 0).length === 0 && (
                    <div className="p-8 text-center text-zinc-500 text-sm">No pending payments! 🎉</div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {view === 'add' && (
            <motion.div key="add" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-6">
              <div className="flex items-center gap-3">
                <button onClick={() => { resetTenantForm(); setView('dashboard'); }} className="p-2 bg-white rounded-full shadow-sm"><ArrowLeft className="w-5 h-5" /></button>
                <h2 className="text-xl font-bold">{formData.id ? 'Edit Tenant' : 'New Tenant'}</h2>
              </div>

              <form onSubmit={handleAddTenant} className="space-y-4">
                <div className="space-y-4 bg-white p-6 rounded-3xl shadow-sm border border-zinc-100">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Full Name</label>
                    <input required type="text" className="w-full bg-zinc-50 border-none rounded-2xl py-3 px-4 focus:ring-2 focus:ring-rose-500" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Phone</label>
                      <input required type="tel" className="w-full bg-zinc-50 border-none rounded-2xl py-3 px-4 focus:ring-2 focus:ring-rose-500" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Joining Date</label>
                      <input required type="date" className="w-full bg-zinc-50 border-none rounded-2xl py-3 px-4 focus:ring-2 focus:ring-rose-500" value={formData.joining_date} onChange={e => setFormData({...formData, joining_date: e.target.value})} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Emergency No.</label>
                      <input type="tel" className="w-full bg-zinc-50 border-none rounded-2xl py-3 px-4 focus:ring-2 focus:ring-rose-500" value={formData.emergency_contact} onChange={e => setFormData({...formData, emergency_contact: e.target.value})} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Blood Group</label>
                      <input type="text" className="w-full bg-zinc-50 border-none rounded-2xl py-3 px-4 focus:ring-2 focus:ring-rose-500" placeholder="e.g. O+" value={formData.blood_group} onChange={e => setFormData({...formData, blood_group: e.target.value})} />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Address</label>
                    <textarea required className="w-full bg-zinc-50 border-none rounded-2xl py-3 px-4 focus:ring-2 focus:ring-rose-500 min-h-[80px]" value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Govt ID Proof</label>
                    <input required type="text" className="w-full bg-zinc-50 border-none rounded-2xl py-3 px-4 focus:ring-2 focus:ring-rose-500" value={formData.id_proof} onChange={e => setFormData({...formData, id_proof: e.target.value})} />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Room</label>
                      <select required className="w-full bg-zinc-50 border-none rounded-2xl py-3 px-4 focus:ring-2 focus:ring-rose-500" value={formData.room_number} onChange={e => setFormData({...formData, room_number: e.target.value, bed_number: 1})}>
                        {rooms.map(r => <option key={r.id} value={r.room_number}>Room {r.room_number}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Bed</label>
                      <select required className="w-full bg-zinc-50 border-none rounded-2xl py-3 px-4 focus:ring-2 focus:ring-rose-500" value={formData.bed_number} onChange={e => setFormData({...formData, bed_number: parseInt(e.target.value)})}>
                        {availableBeds.map(b => <option key={b} value={b}>Bed {b}</option>)}
                        {availableBeds.length === 0 && <option value="">Full</option>}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Monthly Rent (₹)</label>
                      <input required type="number" className="w-full bg-zinc-50 border-none rounded-2xl py-3 px-4 focus:ring-2 focus:ring-rose-500 text-sm" value={formData.monthly_rent} onChange={e => {
                        const val = parseFloat(e.target.value);
                        setFormData({
                          ...formData, 
                          monthly_rent: val,
                          ...(!formData.id ? { total_rent: val } : {})
                        });
                      }} />
                    </div>
                    {formData.id && (
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Total Billed (₹)</label>
                        <input required type="number" className="w-full bg-zinc-50 border-none rounded-2xl py-3 px-4 focus:ring-2 focus:ring-rose-500 text-sm" value={formData.total_rent} onChange={e => setFormData({...formData, total_rent: parseFloat(e.target.value)})} />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Additional Notes</label>
                    <textarea className="w-full bg-zinc-50 border-none rounded-2xl py-3 px-4 focus:ring-2 focus:ring-rose-500 min-h-[60px]" value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} />
                  </div>
                </div>

                <button type="submit" disabled={availableBeds.length === 0 || submitting} className="w-full bg-rose-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-rose-200 active:scale-95 transition-transform disabled:opacity-50 disabled:active:scale-100 flex items-center justify-center gap-2">
                  {submitting && <Loader2 className="w-5 h-5 animate-spin" />}
                  {formData.id ? 'Update Tenant' : 'Confirm Registration'}
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Room Details Modal */}
      <AnimatePresence>
        {selectedRoom !== null && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm">
            <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="bg-white w-full max-w-md rounded-t-[2.5rem] p-8 pb-12 shadow-2xl max-h-[80vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-bold">Room {selectedRoom.room_number}</h3>
                  <p className="text-sm text-zinc-500">{selectedRoom.capacity} Beds Total</p>
                </div>
                <button onClick={() => setSelectedRoom(null)} className="p-2 bg-zinc-100 rounded-full"><X className="w-6 h-6" /></button>
              </div>

              <div className="space-y-3">
                {Array.from({ length: selectedRoom.capacity }).map((_, idx) => {
                  const bedNum = idx + 1;
                  const tenant = activeTenants.find(t => t.room_number.toString() === selectedRoom.room_number.toString() && t.bed_number === bedNum);
                  return (
                    <div key={bedNum} className={`flex items-center justify-between p-4 rounded-2xl border ${tenant ? 'bg-white border-rose-100 shadow-sm' : 'bg-zinc-50 border-zinc-100 border-dashed'}`}>
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${tenant ? 'bg-rose-100 text-rose-600' : 'bg-zinc-200 text-zinc-400'}`}>
                          {bedNum}
                        </div>
                        <div>
                          {tenant ? (
                            <>
                              <p className="font-bold text-zinc-900 text-base">{tenant.name}</p>
                              <p className="text-xs text-zinc-500 flex items-center gap-1 mt-0.5"><Phone className="w-3 h-3" /> {tenant.phone}</p>
                            </>
                          ) : (
                            <>
                              <p className="font-bold text-zinc-400 text-base">Empty Bed</p>
                              <p className="text-xs text-zinc-400 mt-0.5">Available for booking</p>
                            </>
                          )}
                        </div>
                      </div>
                      {tenant ? (
                        <button onClick={() => { setSelectedTenant(tenant); fetchPayments(tenant.id); setView('tenant_details'); setSelectedRoom(null); }} className="bg-rose-50 text-rose-600 px-4 py-2 rounded-xl text-sm font-bold active:scale-95 transition-transform">View</button>
                      ) : (
                        <button onClick={() => { resetTenantForm(); setFormData(prev => ({ ...prev, room_number: selectedRoom.room_number, bed_number: bedNum })); setView('add'); setSelectedRoom(null); }} className="bg-emerald-50 text-emerald-600 px-4 py-2 rounded-xl text-sm font-bold active:scale-95 transition-transform">Book</button>
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Payment Modal */}
      <AnimatePresence>
        {showPaymentModal && selectedTenant && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold">{editingPaymentId ? 'Edit Payment' : 'Record Payment'}</h3>
                <button onClick={() => { setShowPaymentModal(false); setEditingPaymentId(null); setPaymentForm({ amount: 0, date: new Date().toISOString().split('T')[0], method: 'cash', notes: '', rent_month: new Date().toISOString().slice(0, 7) }); }} className="p-2 bg-zinc-100 rounded-full"><X className="w-5 h-5" /></button>
              </div>
              <form onSubmit={handlePaymentSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Amount (₹)</label>
                  <input required type="number" min="1" className="w-full bg-zinc-50 border-none rounded-2xl py-3 px-4 focus:ring-2 focus:ring-rose-500 text-xl font-bold" value={paymentForm.amount || ''} onChange={e => setPaymentForm({...paymentForm, amount: parseFloat(e.target.value)})} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-500 uppercase ml-1">For Month</label>
                    <input required type="month" className="w-full bg-zinc-50 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-rose-500" value={paymentForm.rent_month} onChange={e => setPaymentForm({...paymentForm, rent_month: e.target.value})} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Date Paid</label>
                    <input required type="date" className="w-full bg-zinc-50 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-rose-500" value={paymentForm.date} onChange={e => setPaymentForm({...paymentForm, date: e.target.value})} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Method</label>
                    <select className="w-full bg-zinc-50 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-rose-500" value={paymentForm.method} onChange={e => setPaymentForm({...paymentForm, method: e.target.value})}>
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                      <option value="bank">Bank</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-500 uppercase ml-1">Notes (Optional)</label>
                    <input type="text" className="w-full bg-zinc-50 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-rose-500" placeholder="e.g. Paid partially" value={paymentForm.notes} onChange={e => setPaymentForm({...paymentForm, notes: e.target.value})} />
                  </div>
                </div>
                <button type="submit" disabled={submitting} className="w-full bg-rose-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-rose-200 active:scale-95 transition-transform mt-2 disabled:opacity-50 disabled:active:scale-100 flex items-center justify-center gap-2">
                  {submitting && <Loader2 className="w-5 h-5 animate-spin" />}
                  Save Payment
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast Notifications */}
      <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 max-w-xs pointer-events-none">
        <AnimatePresence>
          {toasts.map(toast => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 80, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 80, scale: 0.9 }}
              className={`pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-2xl shadow-lg text-sm font-medium backdrop-blur-md ${
                toast.type === 'success' ? 'bg-emerald-600 text-white' :
                toast.type === 'error' ? 'bg-rose-600 text-white' :
                'bg-zinc-800 text-white'
              }`}
            >
              {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              {toast.type === 'error' && <AlertCircle className="w-4 h-4 shrink-0" />}
              {toast.type === 'info' && <AlertCircle className="w-4 h-4 shrink-0" />}
              <span className="leading-tight">{toast.message}</span>
              <button onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))} className="ml-1 shrink-0 opacity-70 hover:opacity-100">
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Confirmation Dialog */}
      <AnimatePresence>
        {confirmDialog.open && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-xs rounded-3xl p-6 shadow-2xl text-center"
            >
              <div className="bg-rose-50 w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="w-7 h-7 text-rose-600" />
              </div>
              <h3 className="text-lg font-bold text-zinc-900 mb-2">{confirmDialog.title}</h3>
              <p className="text-sm text-zinc-500 mb-6 leading-relaxed">{confirmDialog.message}</p>
              <div className="flex gap-3">
                <button onClick={closeConfirm} className="flex-1 py-3 rounded-2xl border border-zinc-200 text-zinc-600 font-semibold text-sm active:scale-95 transition-transform">
                  Cancel
                </button>
                <button
                  onClick={() => { confirmDialog.onConfirm(); closeConfirm(); }}
                  className="flex-1 py-3 rounded-2xl bg-rose-600 text-white font-semibold text-sm active:scale-95 transition-transform shadow-lg shadow-rose-200"
                >
                  Confirm
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto z-50 px-6 pb-6 pointer-events-none">
        <nav className="bg-white/90 backdrop-blur-xl border border-zinc-200/60 shadow-2xl shadow-zinc-200/50 rounded-3xl px-4 py-3 flex justify-between items-center pointer-events-auto">
          <button onClick={() => setView('dashboard')} className={`flex flex-col items-center gap-0.5 transition-all min-w-[3rem] ${view === 'dashboard' ? 'text-rose-600 scale-105' : 'text-zinc-400 hover:text-zinc-600'}`}>
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-[9px] font-semibold">Home</span>
          </button>
          <button onClick={() => setView('rooms')} className={`flex flex-col items-center gap-0.5 transition-all min-w-[3rem] ${view === 'rooms' ? 'text-rose-600 scale-105' : 'text-zinc-400 hover:text-zinc-600'}`}>
            <Bed className="w-5 h-5" />
            <span className="text-[9px] font-semibold">Rooms</span>
          </button>
          <button onClick={() => { resetTenantForm(); setView('add'); }} className="bg-rose-600 text-white p-3.5 rounded-2xl shadow-lg shadow-rose-200 active:scale-95 transition-transform -mt-4">
            <Plus className="w-6 h-6" />
          </button>
          <button onClick={() => setView('tenants')} className={`flex flex-col items-center gap-0.5 transition-all min-w-[3rem] ${view === 'tenants' ? 'text-rose-600 scale-105' : 'text-zinc-400 hover:text-zinc-600'}`}>
            <Users className="w-5 h-5" />
            <span className="text-[9px] font-semibold">Tenants</span>
          </button>
          <button onClick={() => setView('alerts')} className={`flex flex-col items-center gap-0.5 transition-all min-w-[3rem] ${view === 'alerts' ? 'text-rose-600 scale-105' : 'text-zinc-400 hover:text-zinc-600'}`}>
            <BellRing className="w-5 h-5" />
            <span className="text-[9px] font-semibold">Alerts</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
