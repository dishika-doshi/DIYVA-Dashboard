import { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useRecoilState, useRecoilValue } from 'recoil';

/* Lucide icons */
import { Plus, Edit, Trash2, Building2, Grip, List, Grid, ArchiveRestore, Archive, Save, Lock, X, Check, Tag, ArrowRight, RefreshCw, AlertCircle, LayoutGrid, ClipboardList } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { PageHeader, PageTabs, SearchField, EmptyState } from '../../Components/Shared/ListUI';
import { Toolbar, Segmented, TableCard, Th, Td } from '../../Components/Shared/PortfolioUI';
import ConfirmDialog from '../../Components/Shared/ConfirmDialog';

/* Global recoil atom */
import { departmentState } from '../../State/departmentAtom';

/* API helpers */
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  updateDepartmentOrder,
} from '../../Services/departmentsApi';
import Audits from '../../Components/Departments/Audits';
import { userRoleState } from '../../State/User';
import DepartmentsIcons from '../../Components/Departments/DepartmentsIcons';
import { permissionMap } from '../../Utils/permissions';
import PermissionWrapper from '../../Wrapper/PermissionWrapper';

const Departments = () => {
  /* ------------------------- State ---------------------------------- */
  const userRole = useRecoilValue(userRoleState)
  const [departments, setDepartments] = useRecoilState(departmentState);
  const [showModal, setShowModal] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deleteDept, setDeleteDept] = useState(null);
  const [archiveDept, setArchiveDept] = useState(null);
  const [formData, setFormData] = useState({
    name: '', description: '', tags: []
  });
  const [inputTagValue, setInputTagValue] = useState(''); // New state for tag input
  const [viewMode, setViewMode] = useState('grid');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [reorderMode, setReorderMode] = useState(false);
  const [orderChanged, setOrderChanged] = useState(false);
  const [dragging, setDragging] = useState(false);
  // const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'audits'

  const [searchParams, setSearchParams] = useSearchParams();

  // Get current tab from URL (default: "overview")
  const currentTab = searchParams.get("tab") || "overview";

  // Change tab and update URL
  const handleTabChange = (id) => {
    setSearchParams({ tab: id });
  };

  // Search only for audits
  const [search, setSearch] = useState("");

  const dragItem = useRef();
  const dragOver = useRef();
  const navigate = useNavigate();
  const initialOrder = useRef([]);
  const tagInputRef = useRef(null);

  /* ------------------------- Fetch on mount ------------------------- */
  useEffect(() => {
    fetchDepartments(showArchived ? 'archived' : 'active');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showArchived]);

  const fetchDepartments = async (status) => {
    setLoading(true);
    setError(null);
    try {
      const response = await getDepartments(status);
      const data = response.data || response;
      setDepartments(data);
      initialOrder.current = data.map(d => d.department_id);
    } catch (e) {
      setError('Unable to load departments');
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  /* ------------------------- Icon map -------------------------------- */
  // const getIcon = name => departmentIcons[name] || <Building2 className="tw-h-5 tw-w-5 tw-text-blue-600" />;

  /* ------------------------- Tag helpers ---------------------------- */
  const commitTag = () => {
    const newTag = inputTagValue.trim().replace(/,$/, '').trim();
    if (!newTag) return;
    if (!formData.tags.includes(newTag)) {
      setFormData({ ...formData, tags: [...formData.tags, newTag] });
    }
    setInputTagValue('');
  };

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commitTag();
    } else if (e.key === 'Backspace' && !inputTagValue && formData.tags.length) {
      removeTag(formData.tags.length - 1);
    }
  };

  const removeTag = (index) => {
    setFormData({
      ...formData,
      tags: formData.tags.filter((_, i) => i !== index)
    });
  };

  /* ------------------------- Display departments helper ------------- */
  const displayDepartments = (
    reorderMode
      ? departments
      : [...departments].sort((a, b) => a.order - b.order)
  ).filter(d => showArchived || d.status !== 'archived');

  /* ------------------------- CRUD handlers -------------------------- */
  const openAddModal = () => {
    setEditingDept(null);
    setFormData({ name: '', description: '', tags: [] });
    setInputTagValue('');
    setShowModal(true);
  };

  const openEditModal = dept => {
    setEditingDept(dept);
    setFormData({
      name: dept.dept_name,
      description: dept.dept_description,
      tags: dept.tags || []
    });
    setInputTagValue('');
    setShowModal(true);
  };

  const handleSubmit = async e => {
    e.preventDefault();
    const pending = inputTagValue.trim().replace(/,$/, '').trim();
    const tags = pending && !formData.tags.includes(pending) ? [...formData.tags, pending] : formData.tags;
    const payload = {
      dept_name: formData.name,
      dept_description: formData.description,
      tags
    };

    try {
      if (editingDept) {
        await updateDepartment(editingDept.department_id, payload);
      } else {
        await createDepartment(payload);
      }
      fetchDepartments(showArchived ? 'archived' : 'active');
      setShowModal(false);
    } catch (e) {
      alert('Operation failed');
      console.error(e);
    }
  };

  const handleArchiveClick = (dept) => {
    setArchiveDept(dept);
  };

  const confirmArchive = async () => {
    if (!archiveDept) return;

    const optimistic = departments.map(d =>
      d.department_id === archiveDept.department_id
        ? { ...d, status: archiveDept.status === 'archived' ? 'active' : 'archived' }
        : d
    );
    setDepartments(optimistic);

    try {
      await updateDepartment(archiveDept.department_id, {
        status: archiveDept.status === 'archived' ? 'active' : 'archived'
      });
      fetchDepartments(showArchived ? 'archived' : 'active');
      setArchiveDept(null);
    } catch (e) {
      setDepartments(departments);
      console.error(e);
      setArchiveDept(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteDept) return;

    try {
      await updateDepartment(deleteDept.department_id, { status: "deleted" });
      fetchDepartments(showArchived ? 'archived' : 'active');
      setDeleteDept(null);
    } catch (e) {
      alert('Failed to delete department');
      console.error(e);
    }
  };

  /* ------------------------- Drag & drop ---------------------------- */
  const startReorder = () => {
    setReorderMode(true);
    initialOrder.current = departments.map(d => d.department_id);
  };

  const cancelReorder = () => {
    setReorderMode(false);
    setOrderChanged(false);
    fetchDepartments(showArchived ? 'archived' : 'active');
  };

  const saveOrder = async () => {
    try {
      const orderPayload = departments.map((d, i) => ({
        department_id: d.department_id,
        order: i + 1
      }));

      await updateDepartmentOrder(orderPayload);
      fetchDepartments(showArchived ? 'archived' : 'active');
      setReorderMode(false);
      setOrderChanged(false);
    } catch (e) {
      console.error(e);
      alert('Failed to save new order');
    }
  };

  const onDragStart = (_, pos) => {
    if (pos === 0) return;
    dragItem.current = pos;
    setDragging(true);
  };

  const onDragEnter = (_, pos) => {
    if (pos === 0) return;
    dragOver.current = pos;
  };

  const onDragEnd = () => {
    setDragging(false);
    if (!reorderMode || dragItem.current === dragOver.current) return;

    const updated = [...departments];
    const [moved] = updated.splice(dragItem.current, 1);
    updated.splice(dragOver.current, 0, moved);

    setDepartments(updated);
    setOrderChanged(true);

    dragItem.current = dragOver.current = null;
  };

  /* ------------------------- Derived view data ---------------------- */
  const query = search.trim().toLowerCase();
  // While reordering we always show the full list so drag indexes match the real order
  const visibleDepartments = reorderMode || currentTab !== 'overview' || !query
    ? displayDepartments
    : displayDepartments.filter(d =>
      (d.dept_name || '').toLowerCase().includes(query) ||
      (d.dept_description || '').toLowerCase().includes(query) ||
      (d.tags || []).some(t => t.toLowerCase().includes(query))
    );

  const canReorder = userRole === 'superadmin' && !showArchived;
  const isArchivedRow = d => d.status === 'archived';

  /* ---- small pieces ---- */
  const TagChips = ({ tags, max = 4 }) => {
    if (!tags || !tags.length) return <span className="dx-text-3" style={{ fontSize: 12.5 }}>No tags</span>;
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {tags.slice(0, max).map((tag, i) => <span key={i} className="dx-chip">{tag}</span>)}
        {tags.length > max && <span className="dx-chip dx-chip-muted">+{tags.length - max}</span>}
      </div>
    );
  };

  const StatusPill = ({ d }) => (
    <span className={`dx-chip ${isArchivedRow(d) ? 'dx-chip-muted' : 'dx-chip-ok'}`} style={{ textTransform: 'capitalize' }}>{d.status}</span>
  );

  const RowActions = ({ d, i }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <PermissionWrapper keyName={permissionMap.updateDepartment}>
        <button onClick={() => openEditModal(d)} className="dx-icon-btn" style={{ width: 34, height: 34 }} title="Edit" aria-label={`Edit ${d.dept_name}`}>
          <Edit size={16} />
        </button>
      </PermissionWrapper>
      <PermissionWrapper keyName={permissionMap.deleteDepartment}>
        {!(d.status === 'active' && i === 0) && (
          <button onClick={() => handleArchiveClick(d)} className="dx-icon-btn" style={{ width: 34, height: 34 }} title={isArchivedRow(d) ? 'Unarchive' : 'Archive'} aria-label={`${isArchivedRow(d) ? 'Unarchive' : 'Archive'} ${d.dept_name}`}>
            {isArchivedRow(d) ? <ArchiveRestore size={16} /> : <Archive size={16} />}
          </button>
        )}
      </PermissionWrapper>
      <PermissionWrapper keyName={permissionMap.deleteDepartment}>
        {isArchivedRow(d) && (
          <button onClick={() => setDeleteDept(d)} className="dx-icon-btn" style={{ width: 34, height: 34, color: 'var(--bad)' }} title="Delete permanently" aria-label={`Delete ${d.dept_name}`}>
            <Trash2 size={16} />
          </button>
        )}
      </PermissionWrapper>
    </div>
  );

  const dragProps = (i) => ({
    draggable: reorderMode && i !== 0,
    onDragStart: e => onDragStart(e, i),
    onDragEnter: e => onDragEnter(e, i),
    onDragEnd,
    onDragOver: e => e.preventDefault(),
  });

  /* ------------------------- JSX ----------------------------------- */
  return (
    <div className="tw-h-full tw-flex tw-flex-col">
      <div className="dx-scroll tw-flex-1 tw-overflow-y-auto">
        <div className="tw-mx-auto tw-w-full tw-max-w-7xl">
          <PageHeader icon={Building2} title="Departments" subtitle="Organise your teams, their workflow order and who belongs where">
            {currentTab === 'overview' && (
              <PermissionWrapper keyName={permissionMap.createDepartment}>
                <button onClick={openAddModal} className="dx-btn dx-btn-primary tw-whitespace-nowrap">
                  <Plus size={16} />
                  Add department
                </button>
              </PermissionWrapper>
            )}
          </PageHeader>

          <div style={{ marginBottom: 16 }}>
            <PageTabs
              layoutId="dept-tabs"
              active={currentTab}
              onChange={handleTabChange}
              tabs={[
                { id: 'overview', label: 'Overview', icon: LayoutGrid },
                { id: 'audits', label: 'Audits', icon: ClipboardList },
              ]}
            />
          </div>

          {/* Toolbar */}
          <Toolbar>
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder={currentTab === 'overview' ? 'Search departments, descriptions or tags…' : 'Search by stage, action, user…'}
              className="tw-w-full md:tw-w-[360px]"
            />
            {currentTab === 'overview' && (
              <div className="tw-ml-auto tw-flex tw-flex-wrap tw-items-center tw-gap-3">
                <PermissionWrapper keyName={permissionMap.viewDepartment}>
                  <Segmented
                    layoutId="dept-status"
                    ariaLabel="Department status"
                    value={showArchived ? 'archived' : 'active'}
                    onChange={v => { setReorderMode(false); setOrderChanged(false); setShowArchived(v === 'archived'); }}
                    options={[
                      { value: 'active', label: 'Active', icon: Building2 },
                      { value: 'archived', label: 'Archived', icon: ArchiveRestore },
                    ]}
                  />
                </PermissionWrapper>

                <Segmented
                  layoutId="dept-view"
                  ariaLabel="View mode"
                  value={viewMode}
                  onChange={setViewMode}
                  options={[
                    { value: 'grid', label: 'Grid', icon: Grid },
                    { value: 'list', label: 'List', icon: List },
                  ]}
                />

                {canReorder && !reorderMode && (
                  <button onClick={startReorder} disabled={!!query} title={query ? 'Clear the search to reorder' : 'Change department order'} className="dx-btn dx-btn-ghost">
                    <Grip size={16} />
                    Reorder
                  </button>
                )}
              </div>
            )}
          </Toolbar>

          {currentTab === 'audits' ? (
            <div style={{ paddingBottom: 24 }}>
              <Audits search={search} />
            </div>
          ) : (
            <>
              {/* Reorder banner */}
              <AnimatePresence initial={false}>
                {reorderMode && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{ overflow: 'hidden' }}
                  >
                    <div
                      className="tw-flex tw-flex-wrap tw-items-center tw-gap-3"
                      style={{ marginBottom: 16, padding: '12px 16px', borderRadius: 16, background: 'var(--brand-soft)', border: '1px dashed var(--brand)' }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, borderRadius: 10, background: 'var(--surface)', color: 'var(--brand)' }}>
                        <Grip size={17} />
                      </span>
                      <div style={{ flex: 1, minWidth: 200 }}>
                        <p className="dx-title" style={{ fontSize: 13.5, fontWeight: 700 }}>Reorder mode</p>
                        <p className="dx-text-2" style={{ fontSize: 12.5 }}>Drag a department to a new position. The first department is fixed.</p>
                      </div>
                      <button onClick={cancelReorder} className="dx-btn dx-btn-ghost dx-btn-sm">Cancel</button>
                      <button onClick={saveOrder} disabled={!orderChanged} className="dx-btn dx-btn-primary dx-btn-sm">
                        <Save size={14} />
                        Save order
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {error ? (
                <div className="dx-card">
                  <EmptyState icon={AlertCircle} title="Couldn’t load departments" text="The server didn’t respond. Check your connection and try again.">
                    <button onClick={() => { setError(null); fetchDepartments(showArchived ? 'archived' : 'active'); }} className="dx-btn dx-btn-primary">
                      <RefreshCw size={16} />
                      Retry
                    </button>
                  </EmptyState>
                </div>
              ) : loading ? (
                <div className="tw-grid tw-grid-cols-1 tw-gap-5 sm:tw-grid-cols-2 xl:tw-grid-cols-3">
                  {Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className="dx-card" style={{ padding: 20 }}>
                      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                        <div className="dx-skel" style={{ width: 48, height: 48, flexShrink: 0 }} />
                        <div style={{ flex: 1 }}>
                          <div className="dx-skel" style={{ height: 14, width: '60%', marginBottom: 8 }} />
                          <div className="dx-skel" style={{ height: 10, width: '30%' }} />
                        </div>
                      </div>
                      <div className="dx-skel" style={{ height: 10, width: '95%', margin: '18px 0 8px' }} />
                      <div className="dx-skel" style={{ height: 10, width: '70%' }} />
                    </div>
                  ))}
                </div>
              ) : visibleDepartments.length === 0 ? (
                <div className="dx-card">
                  <EmptyState
                    icon={Building2}
                    title={query ? 'No matching departments' : showArchived ? 'No archived departments' : 'No departments yet'}
                    text={query ? 'Try a different search term.' : showArchived ? 'Archived departments will appear here.' : 'Create your first department to get started.'}
                  >
                    {!query && !showArchived && (
                      <PermissionWrapper keyName={permissionMap.createDepartment}>
                        <button onClick={openAddModal} className="dx-btn dx-btn-primary"><Plus size={16} />Add department</button>
                      </PermissionWrapper>
                    )}
                  </EmptyState>
                </div>
              ) : viewMode === 'list' ? (
                /* ---------------------- LIST VIEW --------------------- */
                <TableCard>
                  <thead>
                    <tr>
                      <Th>Department</Th>
                      <Th>Description</Th>
                      <Th>Tags</Th>
                      <Th>Status</Th>
                      {!reorderMode && <Th align="right">Actions</Th>}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleDepartments.map((d, i) => (
                      <tr
                        key={d.department_id}
                        {...dragProps(i)}
                        className="hover:tw-bg-[var(--surface-2)]"
                        style={{ cursor: reorderMode && i !== 0 ? 'grab' : 'default', opacity: dragging && dragItem.current === i ? 0.45 : 1 }}
                      >
                        <Td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            {reorderMode && (i === 0 ? <Lock size={16} className="dx-text-3" /> : <Grip size={16} className="dx-text-3" />)}
                            <span className="dx-icon-box" style={{ width: 40, height: 40, borderRadius: 12, flexShrink: 0 }}>
                              <DepartmentsIcons deptName={d.dept_name} />
                            </span>
                            <button onClick={() => navigate(`/departments/${d.department_id}`)} className="dx-title hover:tw-underline" style={{ fontSize: 14, fontWeight: 600, textAlign: 'left' }}>
                              {d.dept_name}
                            </button>
                          </div>
                        </Td>
                        <Td className="dx-text-2" style={{ whiteSpace: 'normal', minWidth: 240, maxWidth: 360 }}>
                          <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{d.dept_description}</span>
                        </Td>
                        <Td style={{ whiteSpace: 'normal', minWidth: 160 }}><TagChips tags={d.tags} max={3} /></Td>
                        <Td><StatusPill d={d} /></Td>
                        {!reorderMode && <Td style={{ textAlign: 'right' }}><div style={{ display: 'inline-flex' }}><RowActions d={d} i={i} /></div></Td>}
                      </tr>
                    ))}
                  </tbody>
                </TableCard>
              ) : (
                /* ---------------------- GRID VIEW --------------------- */
                <div className="tw-grid tw-grid-cols-1 tw-gap-5 sm:tw-grid-cols-2 xl:tw-grid-cols-3" style={{ paddingBottom: 24 }}>
                  {visibleDepartments.map((d, i) => (
                    <motion.div
                      key={d.department_id}
                      initial={reorderMode ? false : { opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: reorderMode ? 0 : Math.min(i, 12) * 0.035, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <div
                        {...dragProps(i)}
                        className="dx-card tw-group"
                        style={{
                          position: 'relative',
                          display: 'flex',
                          flexDirection: 'column',
                          height: '100%',
                          padding: 20,
                          transition: 'transform .2s, box-shadow .2s, opacity .2s',
                          cursor: reorderMode && i !== 0 ? 'grab' : 'default',
                          opacity: dragging && dragItem.current === i ? 0.45 : isArchivedRow(d) ? 0.85 : 1,
                          outline: reorderMode && i !== 0 ? '1.5px dashed var(--brand)' : 'none',
                          outlineOffset: -1,
                        }}
                        onMouseEnter={e => { if (!reorderMode) e.currentTarget.style.transform = 'translateY(-3px)'; }}
                        onMouseLeave={e => { e.currentTarget.style.transform = 'none'; }}
                      >
                        {reorderMode && (
                          <span style={{ position: 'absolute', top: 14, right: 14 }} className="dx-text-3">
                            {i === 0 ? <Lock size={16} /> : <Grip size={16} />}
                          </span>
                        )}

                        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                          <span className="dx-icon-box" style={{ width: 50, height: 50, borderRadius: 16, flexShrink: 0 }}>
                            <DepartmentsIcons deptName={d.dept_name} />
                          </span>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <button
                              onClick={() => navigate(`/departments/${d.department_id}`)}
                              className="dx-title hover:tw-underline"
                              style={{ display: 'block', textAlign: 'left', fontSize: 16, fontWeight: 700, lineHeight: 1.25 }}
                            >
                              {d.dept_name}
                            </button>
                            <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
                              <StatusPill d={d} />
                              <span className="dx-text-3" style={{ fontSize: 12, fontWeight: 600 }}>Step {String(i + 1).padStart(2, '0')}</span>
                            </div>
                          </div>
                        </div>

                        <p className="dx-text-2" style={{ marginTop: 14, fontSize: 13.5, lineHeight: 1.55, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', minHeight: 62 }}>
                          {d.dept_description || 'No description added.'}
                        </p>

                        <div style={{ marginTop: 14 }}><TagChips tags={d.tags} /></div>

                        <div style={{ marginTop: 'auto', paddingTop: 16 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                            <button
                              onClick={() => navigate(`/departments/${d.department_id}`)}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 600, color: 'var(--brand)' }}
                            >
                              Open
                              <ArrowRight size={15} />
                            </button>
                            {!reorderMode && <RowActions d={d} i={i} />}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ---------------------- Add / edit department --------------------------- */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            key="dept-modal"
            className="tw-fixed tw-inset-0 tw-z-999 tw-flex tw-items-end tw-justify-center sm:tw-items-center sm:tw-p-4"
            style={{ background: 'rgba(8,14,28,.55)', backdropFilter: 'blur(6px)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={e => e.target === e.currentTarget && setShowModal(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="dept-modal-title"
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="dx-card tw-flex tw-max-h-[94vh] tw-w-full tw-max-w-[520px] tw-flex-col tw-overflow-hidden tw-rounded-b-none tw-p-0 sm:tw-rounded-b-[20px]"
              style={{ boxShadow: 'var(--shadow-pop)' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '20px 24px', background: 'linear-gradient(120deg,var(--banner-a),var(--banner-b))', borderBottom: '1px solid var(--line)' }}>
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 46, height: 46, borderRadius: 16, color: '#fff', background: 'linear-gradient(135deg,#0a6cff,#7c5cff)', boxShadow: '0 10px 22px -10px rgba(10,108,255,.7)' }}>
                  {editingDept ? <Edit size={20} /> : <Building2 size={21} />}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 id="dept-modal-title" className="dx-title" style={{ fontSize: 17, fontWeight: 700 }}>{editingDept ? 'Edit department' : 'Add new department'}</h3>
                  <p className="dx-text-2" style={{ fontSize: 13 }}>{editingDept ? 'Update the details below' : 'Name it, describe it and add a few tags'}</p>
                </div>
                <button type="button" onClick={() => setShowModal(false)} className="dx-icon-btn" aria-label="Close"><X size={18} /></button>
              </div>

              <form onSubmit={handleSubmit} className="tw-flex tw-min-h-0 tw-flex-1 tw-flex-col">
                <div className="dx-scroll tw-flex-1 tw-overflow-y-auto" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <div>
                    <label htmlFor="dept-name" className="dx-title" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                      Department name <span style={{ color: 'var(--bad)' }}>*</span>
                    </label>
                    <input
                      id="dept-name"
                      type="text"
                      value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                      className="dx-input"
                      placeholder="e.g. Design Engineering"
                      required
                      autoFocus
                    />
                  </div>

                  <div>
                    <label htmlFor="dept-desc" className="dx-title" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                      Description <span style={{ color: 'var(--bad)' }}>*</span>
                    </label>
                    <textarea
                      id="dept-desc"
                      rows={3}
                      value={formData.description}
                      onChange={e => setFormData({ ...formData, description: e.target.value })}
                      className="dx-input"
                      style={{ height: 'auto', paddingTop: 12, paddingBottom: 12, resize: 'none' }}
                      placeholder="What does this department take care of?"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="dept-tags" className="dx-title" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                      <Tag size={13} className="dx-text-3" />
                      Tags <span className="dx-text-3" style={{ fontSize: 11, fontWeight: 500 }}>optional · press Enter to add</span>
                    </label>
                    <div
                      className="dx-input"
                      style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, height: 'auto', minHeight: 44, paddingTop: 8, paddingBottom: 8 }}
                      onClick={() => tagInputRef.current?.focus()}
                    >
                      {formData.tags.map((tag, index) => (
                        <span key={index} className="dx-chip">
                          {tag}
                          <button type="button" onClick={e => { e.stopPropagation(); removeTag(index); }} aria-label={`Remove tag ${tag}`} style={{ display: 'flex', marginLeft: 2, opacity: 0.7 }}>
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                      <input
                        id="dept-tags"
                        type="text"
                        ref={tagInputRef}
                        value={inputTagValue}
                        onChange={e => setInputTagValue(e.target.value)}
                        onKeyDown={handleTagKeyDown}
                        onBlur={commitTag}
                        placeholder={formData.tags.length ? '' : 'Add a tag and press Enter'}
                        style={{ flex: 1, minWidth: 120, background: 'transparent', outline: 'none', fontSize: 14, color: 'var(--text)' }}
                      />
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, padding: '16px 24px', background: 'var(--surface-2)', borderTop: '1px solid var(--line)' }}>
                  <button type="button" onClick={() => setShowModal(false)} className="dx-btn dx-btn-ghost">Cancel</button>
                  <button type="submit" className="dx-btn dx-btn-primary" style={{ minWidth: 150 }}>
                    <Check size={16} />
                    {editingDept ? 'Update department' : 'Add department'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------------------- Archive / unarchive --------------------------- */}
      <ConfirmDialog
        open={!!archiveDept}
        tone={archiveDept?.status === 'archived' ? 'ok' : 'warn'}
        title={archiveDept?.status === 'archived' ? 'Unarchive department?' : 'Archive department?'}
        confirmLabel={archiveDept?.status === 'archived' ? 'Unarchive' : 'Archive'}
        onConfirm={confirmArchive}
        onCancel={() => setArchiveDept(null)}
      >
        {archiveDept?.status === 'archived'
          ? <>“{archiveDept?.dept_name}” will become active again.</>
          : <>“{archiveDept?.dept_name}” will be hidden from the active departments list. You can restore it any time from the Archived view.</>}
      </ConfirmDialog>

      {/* ---------------------- Delete --------------------------- */}
      <ConfirmDialog
        open={!!deleteDept}
        tone="bad"
        title="Delete department permanently?"
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteDept(null)}
      >
        <strong>{deleteDept?.dept_name}</strong> will be permanently deleted. This action cannot be undone.
      </ConfirmDialog>
    </div>
  );
};

export default Departments;
