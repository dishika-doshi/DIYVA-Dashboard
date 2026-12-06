import React, { useState, useRef, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";

import {
  Activity,
  Clock,
  User,
  ArrowRight,
  Eye,
  X,
  FileText,
  GitBranch,
  Plus,
  Edit3,
  Trash2,
  RefreshCw,
  Archive,
  RotateCcw,
  ChevronLeft,
  Edit,
  Users,
  Grip,
  Save,
} from "lucide-react";
import EmployeeFormModal from "../../Components/Employee/EmployeeFormModal";
import DepartmentsIcons from "../../Components/Departments/DepartmentsIcons";
import { backendUrl } from "../../Utils/constant";
import axios from "axios";
import PermissionWrapper from "../../Wrapper/PermissionWrapper";
import { permissionMap } from "../../Utils/permissions";
import { formatUTCByCountryCode } from "../../Utils/Functions/utils";

const DepartmentDetails = () => {
  const { deptId } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');    // overview / audits

  const [department, setDepartment] = useState(null);
  const [stages, setStages] = useState([]);
  const [showStepModal, setShowStepModal] = useState(false);
  const [editingStage, setEditingStage] = useState(null);
  const [deleteStage, setDeleteStage] = useState(null);

  // Search only for audits
  const [search, setSearch] = useState("");

  const [stepForm, setStepForm] = useState({
    stage_name: "",
    stage_description: "",
    is_terminal: false,
    tags: [],
  });
  const [tagInput, setTagInput] = useState("");

  const [openEmployeeModel, setOpenEmployeeModel] = useState(false);
  const [editingEmployee] = useState(null);

  const [orderChanged, setOrderChanged] = useState(false);


  // Drag-and-drop refs
  const dragStage = useRef();
  const dragOverStep = useRef();

  const token = localStorage.getItem("token");

  /* ===== FETCH DEPARTMENT ON LOAD ===== */
  useEffect(() => {
    if (deptId) getDepartment(deptId, token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deptId]);

  const getDepartment = async (departmentId, token) => {
    try {
      const res = await fetch(
        `${backendUrl}/dept/get-department/${departmentId}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );
      if (!res.ok) throw new Error(`Failed to fetch department: ${res.status}`);

      const data = await res.json();
      setDepartment(data?.data?.dept_details);
      setStages(
        (data?.data?.stages || []).sort((a, b) => a.order - b.order)
      );
    } catch (err) {
      console.error("Error fetching department:", err);
    }
  };

  /* ====== STAGE CRUD ====== */
  const createStage = async (payload) => {
    try {
      const res = await fetch(`${backendUrl}/stages/create-stage`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        console.error("createStage failed:", res.status, await res.text());
        return;
      }
      await getDepartment(deptId, token);
    } catch (err) {
      console.error("createStage error:", err);
    }
  };

  const updateStage = async (deptId, stageId, body) => {
    try {
      const res = await fetch(
        `${backendUrl}/stages/update-stage/${deptId}/${stageId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(body),
        }
      );
      if (!res.ok) {
        console.error("updateStage failed:", res.status, await res.text());
        return;
      }
      await getDepartment(deptId, token);
    } catch (err) {
      console.error("updateStage error:", err);
    }
  };


  const handleDeleteStage = async (stageId, stageName) => {
    try {
      const res = await fetch(
        `${backendUrl}/stages/update-stage/${department.department_id}/${stageId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            stage_name: stageName,
            status: "deleted"
          }),
        }
      );

      if (!res.ok) {
        console.error("deleteStage failed:", res.status, await res.text());
        return false;
      }

      // Refresh department data to get updated stages
      await getDepartment(deptId, token);
      return true;
    } catch (err) {
      console.error("deleteStage error:", err);
      return false;
    }
  };


  /* ====== REORDER API ====== */
  const shuffleStages = async (deptId, orderedSteps) => {
    try {
      const res = await fetch(
        `${backendUrl}/stages/shuffle-stages/${deptId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(orderedSteps),
        }
      );
      if (!res.ok) {
        console.error("shuffleStages failed:", res.status, await res.text());
        return;
      }
      await getDepartment(deptId, token);
    } catch (err) {
      console.error("shuffleStages error:", err);
    }
  };

  /* ====== DRAG-AND-DROP ====== */
  const handleStepDragStart = (_e, position) => {
    if (department?.order === 1 && position === 0) return;
    dragStage.current = position;
  };

  const handleStepDragEnter = (_e, position) => {
    if (department?.order === 1 && position === 0) return;
    dragOverStep.current = position;
  };

  const handleStepDrop = () => {
    if (
      dragStage.current === undefined ||
      dragOverStep.current === undefined
    ) {
      dragStage.current = null;
      dragOverStep.current = null;
      return;
    }

    if (dragStage.current !== dragOverStep.current) {
      const reordered = [...stages];
      const [moved] = reordered.splice(dragStage.current, 1);
      reordered.splice(dragOverStep.current, 0, moved);

      const updated = reordered.map((s, idx) => ({ ...s, order: idx + 1 }));
      setStages(updated);

      // NEW
      setOrderChanged(true);
    }

    dragStage.current = null;
    dragOverStep.current = null;
  };

  /* ====== TAG HELPERS ====== */
  const addTag = (tag) => {
    if (!stepForm.tags.includes(tag)) {
      setStepForm({ ...stepForm, tags: [...stepForm.tags, tag] });
    }
    setTagInput("");
  };

  const removeTag = (i) => {
    setStepForm({
      ...stepForm,
      tags: stepForm.tags.filter((_, idx) => idx !== i),
    });
  };

  /* ====== STEP MODAL HANDLERS ====== */
  const handleAddStep = () => {
    setEditingStage(null);
    setStepForm({
      stage_name: "",
      stage_description: "",
      is_terminal: false,
      tags: [],
    });
    setShowStepModal(true);
  };

  const handleEditStep = (stage) => {
    setEditingStage(stage);
    setStepForm({
      stage_name: stage.stage_name,
      stage_description: stage.stage_description,
      tags: stage.tags || [],
    });
    setShowStepModal(true);
  };


  const handleStepSubmit = async (e) => {
    e.preventDefault();
    if (!department) return;

    const payload = {
      stage_name: stepForm.stage_name,
      stage_description: stepForm.stage_description,
      department_id: department.department_id,
    };

    // Only add tags if not empty and has at least one non-empty value
    if (stepForm.tags && stepForm.tags.length > 0) {
      payload.tags = stepForm.tags;
    }

    if (editingStage) {
      await updateStage(
        department.department_id,
        editingStage.stage_id,
        payload
      );
    } else {
      await createStage(payload);
    }

    setShowStepModal(false);
    setEditingStage(null);
  };

  /* ====== SAVE DEPARTMENT CHANGES ====== */
  const saveOrder = async () => {
    if (!department || !orderChanged) return;          // guard

    const payload = stages.map((s, idx) => ({
      stage_id: s.stage_id,
      order: idx + 1,
    }));

    await shuffleStages(department.department_id, payload);

    // NEW
    setOrderChanged(false);
  };


  /* ====== RENDER ====== */
  if (!department)
    return (
      <div className="tw-flex tw-items-center tw-justify-center tw-min-h-screen">
        <p className="tw-text-gray-500 tw-text-lg">Loading department...</p>
      </div>
    );

  return (
    <div className="tw-space-y-6">
      {/* BACK */}
      <button
        onClick={() => navigate("/departments")}
        className="tw-inline-flex tw-items-center tw-text-blue-600 hover:tw-text-blue-800"
      >
        <ChevronLeft className="tw-h-4 tw-w-4 tw-mr-1" />
        Back to Departments
      </button>

      <div className="tw-border-b tw-border-gray-200 tw-flex tw-justify-between tw-items-center">
        <nav className="tw-flex tw-space-x-8">
          <button
            onClick={() => setActiveTab('overview')}
            className={`tw-py-4 tw-px-1 tw-border-b-2 tw-font-medium tw-text-sm ${activeTab === 'overview' ? 'tw-border-blue-500 tw-text-blue-600' : 'tw-border-transparent tw-text-gray-500 hover:tw-text-gray-700 hover:tw-border-gray-300'}`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab('audits')}
            className={`tw-py-4 tw-px-1 tw-border-b-2 tw-font-medium tw-text-sm ${activeTab === 'audits' ? 'tw-border-blue-500 tw-text-blue-600' : 'tw-border-transparent tw-text-gray-500 hover:tw-text-gray-700 hover:tw-border-gray-300'}`}
          >
            Audits
          </button>
        </nav>

        {activeTab === 'audits' && (
          <div>
            <input
              type="text"
              className="tw-w-64 tw-px-4 tw-py-2 tw-border tw-border-gray-300 tw-rounded-lg focus:tw-outline-none focus:tw-ring-2 focus:tw-ring-blue-400 tw-shadow-sm tw-transition"
              placeholder="Search by stage, action, user..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
      </div>

      {activeTab === "overview" ? (
        <>
          {/* HEADER */}
          <div className="tw-bg-white tw-rounded-xl tw-shadow-sm tw-border tw-border-gray-200 tw-p-4 sm:tw-p-6">
            <div className="tw-flex tw-flex-col sm:tw-flex-row sm:tw-items-start sm:tw-justify-between tw-gap-4">

              {/* LEFT SECTION */}
              <div className="tw-flex tw-items-start tw-gap-4 tw-min-w-0">

                {/* ICON */}
                <div className="tw-w-12 tw-h-12 sm:tw-w-16 sm:tw-h-16 tw-bg-blue-100 tw-rounded-lg tw-flex tw-items-center tw-justify-center tw-flex-shrink-0">
                  <DepartmentsIcons deptName={department.dept_name} />
                </div>

                {/* TEXT CONTENT */}
                <div className="tw-min-w-0">

                  <h1 className="tw-text-lg sm:tw-text-2xl tw-font-bold tw-break-words">
                    {department.dept_name}
                  </h1>

                  <p className="tw-mt-1 tw-text-sm sm:tw-text-base tw-text-gray-600 tw-break-words tw-line-clamp-2">
                    {department.dept_description}
                  </p>

                  {/* TAGS */}
                  {department.tags?.length > 0 && (
                    <div className="tw-mt-2 tw-flex tw-flex-wrap tw-gap-2">
                      {department.tags.map((tag, i) => (
                        <span
                          key={i}
                          className="tw-bg-blue-50 tw-text-blue-700 tw-text-xs tw-font-medium tw-px-2.5 tw-py-0.5 tw-rounded-full"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* CREATED DATE */}
                  <div className="tw-mt-2 tw-text-xs sm:tw-text-sm tw-text-gray-700">
                    <span className="tw-font-medium">Created:&nbsp;</span>
                    {formatUTCByCountryCode(department.created_at)}
                  </div>

                </div>
              </div>

              {/* RIGHT SECTION (STATUS) */}
              <div className="tw-flex tw-justify-start sm:tw-justify-end">
                <div className="tw-flex tw-items-center tw-bg-gray-100 tw-px-3 tw-py-1 tw-rounded-full tw-text-xs sm:tw-text-sm">
                  <Users className="tw-h-4 tw-w-4 tw-mr-1" />
                  <span className="tw-capitalize">{department.status}</span>
                </div>
              </div>

            </div>
          </div>


          {/* STAGES */}
          <div className="tw-bg-white tw-rounded-xl tw-shadow-sm tw-border tw-border-gray-200">
            <div className="tw-px-6 tw-py-4 tw-border-b tw-border-gray-200 tw-flex tw-justify-between tw-items-center">
              <h2 className="tw-text-lg tw-font-semibold">Process Steps</h2>
              <div className="tw-flex tw-items-center tw-gap-2">
                <PermissionWrapper keyName={permissionMap.createStage}>
                  <button
                    onClick={handleAddStep}
                    className="tw-inline-flex tw-items-center tw-px-3 tw-py-1 tw-bg-blue-600 tw-text-white tw-rounded-lg hover:tw-bg-blue-700 tw-text-sm"
                  >
                    <Plus className="tw-h-4 tw-w-4 tw-mr-1" />
                    Add Stage
                  </button>
                </PermissionWrapper>

                <PermissionWrapper keyName={permissionMap.updateStage}>
                  <button
                    onClick={saveOrder}
                    disabled={!orderChanged}
                    className={`tw-inline-flex tw-items-center tw-px-3 tw-py-1 tw-rounded-lg tw-text-sm ${orderChanged ? "tw-bg-gray-100 hover:tw-bg-gray-200" : "tw-bg-gray-50 tw-text-gray-400 tw-cursor-not-allowed"}`}
                  >
                    <Save className="tw-h-4 tw-w-4 tw-mr-1" />
                    Save Order
                  </button>
                </PermissionWrapper>
              </div>
            </div>

            <div className="tw-divide-y tw-divide-gray-200">
              {stages.length === 0 ? (
                <div className="tw-p-8 tw-text-center tw-text-gray-500">
                  No stages added yet
                </div>
              ) : (
                stages
                  .sort((a, b) => a.order - b.order)
                  .map((stage, idx) => (
                    <div
                      key={stage.stage_id}
                      draggable={department?.order !== 1 || idx !== 0}
                      onDragStart={(e) => handleStepDragStart(e, idx)}
                      onDragEnter={(e) => handleStepDragEnter(e, idx)}
                      onDragEnd={handleStepDrop}
                      onDragOver={(e) => e.preventDefault()}
                      className="tw-grid tw-grid-cols-12 tw-gap-4 tw-px-6 tw-py-4 tw-items-center hover:tw-bg-gray-50"
                    >
                      {/* drag handle */}
                      <PermissionWrapper keyName={permissionMap.updateStage}>
                        <div className="tw-col-span-1 tw-flex tw-justify-center">
                          {(department?.order !== 1 || idx !== 0) && (
                            <Grip className="tw-h-4 tw-w-4 tw-text-gray-400 tw-cursor-grab active:tw-cursor-grabbing" />
                          )}
                        </div>
                      </PermissionWrapper>

                      {/* order */}
                      <div className="tw-col-span-1 tw-flex tw-justify-center">
                        <div className="tw-w-8 tw-h-8 tw-bg-gray-100 tw-rounded-full tw-flex tw-items-center tw-justify-center">
                          {stage.order}
                        </div>
                      </div>

                      {/* details */}
                      <div className="tw-col-span-7">
                        <h3 className="tw-font-medium">{stage.stage_name}</h3>
                        <p className="tw-text-sm tw-text-gray-600 tw-mt-1">
                          {stage.stage_description}
                        </p>
                        {stage.tags?.length > 0 && (
                          <div className="tw-mt-2 tw-flex tw-flex-wrap tw-gap-1">
                            {stage.tags.map((t, i) => (
                              <span
                                key={i}
                                className="tw-bg-blue-50 tw-text-blue-700 tw-text-xs tw-font-medium tw-px-2.5 tw-py-0.5 tw-rounded-full"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* actions */}
                      <div className="tw-col-span-3 tw-flex tw-space-x-2">
                        <PermissionWrapper keyName={permissionMap.updateStage}>
                          <button
                            onClick={() => handleEditStep(stage)}
                            className="tw-px-3 tw-py-1 tw-text-gray-400 hover:tw-text-blue-600 hover:tw-bg-blue-50 tw-rounded-lg"
                          >
                            <Edit className="tw-h-4 tw-w-4" />
                          </button>
                        </PermissionWrapper>

                        <PermissionWrapper keyName={permissionMap.deleteStage}>
                          <button
                            onClick={() => setDeleteStage(stage)}
                            className={`${idx === 0 ? "tw-hidden" : ""} tw-px-3 tw-py-1 tw-text-gray-400 hover:tw-text-red-600 hover:tw-bg-red-50 tw-rounded-lg`}
                          >
                            <Trash2 className="tw-h-4 tw-w-4" />
                          </button>
                        </PermissionWrapper>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>

          {/* STAGE MODAL */}
          {showStepModal && (
            <div className="tw-fixed tw-inset-0 tw-bg-gray-900 tw-bg-opacity-75 tw-flex tw-items-center tw-justify-center tw-z-50 tw-p-4">
              <div className="tw-bg-white tw-rounded-xl tw-shadow-xl tw-max-w-md tw-w-full">
                <div className="tw-px-6 tw-py-4 tw-border-b tw-border-gray-200 tw-flex tw-justify-between tw-items-center">
                  <h3 className="tw-text-lg tw-font-semibold">
                    {editingStage ? "Edit Step" : "Add New Step"}
                  </h3>
                  <button
                    onClick={() => {
                      setShowStepModal(false);
                      setEditingStage(null);
                    }}
                    className="tw-text-gray-400 hover:tw-text-gray-600"
                  >
                    <X className="tw-h-5 tw-w-5" />
                  </button>
                </div>

                <form onSubmit={handleStepSubmit} className="tw-p-6 tw-space-y-4">
                  <div>
                    <label className="tw-block tw-text-sm tw-font-medium tw-mb-2">
                      Stage Name
                    </label>
                    <input
                      type="text"
                      value={stepForm.stage_name}
                      onChange={(e) =>
                        setStepForm({ ...stepForm, stage_name: e.target.value })
                      }
                      className="tw-w-full tw-px-3 tw-py-2 tw-border tw-rounded-lg focus:tw-ring-2 focus:tw-ring-blue-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="tw-block tw-text-sm tw-font-medium tw-mb-2">
                      Description
                    </label>
                    <textarea
                      value={stepForm.stage_description}
                      onChange={(e) =>
                        setStepForm({
                          ...stepForm,
                          stage_description: e.target.value,
                        })
                      }
                      rows={3}
                      className="tw-w-full tw-px-3 tw-py-2 tw-border tw-rounded-lg focus:tw-ring-2 focus:tw-ring-blue-500"
                      required
                    />
                  </div>

                  {/* TAGS */}
                  <div>
                    <label className="tw-block tw-text-sm tw-font-medium tw-mb-2">
                      Tags
                    </label>

                    <div className="tw-flex tw-pb-3">
                      <input
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (["Enter", ","].includes(e.key) && tagInput.trim()) {
                            e.preventDefault();
                            addTag(tagInput.trim());
                          }
                        }}
                        placeholder="Type and press Enter"
                        className="tw-flex-1 tw-px-3 tw-py-2 tw-border tw-rounded-lg focus:tw-ring-2 focus:tw-ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => tagInput.trim() && addTag(tagInput.trim())}
                        className="tw-ml-2 tw-px-4 tw-py-2 tw-bg-blue-600 tw-text-white tw-rounded-lg hover:tw-bg-blue-700"
                      >
                        Add
                      </button>
                    </div>

                    {stepForm.tags.length > 0 && (
                      <div className="tw-flex tw-flex-wrap tw-gap-2">
                        {stepForm.tags.map((tag, i) => (
                          <div
                            key={i}
                            className="tw-flex tw-items-center tw-bg-blue-100 tw-text-blue-800 tw-text-xs tw-font-medium tw-pl-2 tw-pr-1 tw-py-1 tw-rounded-full"
                          >
                            {tag}
                            <button
                              type="button"
                              onClick={() => removeTag(i)}
                              className="tw-ml-1 hover:tw-text-blue-900"
                            >
                              <X className="tw-h-3 tw-w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="tw-flex tw-space-x-3 tw-pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setShowStepModal(false);
                        setEditingStage(null);
                      }}
                      className="tw-flex-1 tw-px-4 tw-py-2 tw-border tw-rounded-lg hover:tw-bg-gray-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="tw-flex-1 tw-px-4 tw-py-2 tw-bg-blue-600 tw-text-white tw-rounded-lg hover:tw-bg-blue-700"
                    >
                      {editingStage ? "Update" : "Add"} Stage
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Delete pop-up for stage */}
          {deleteStage && (
            <div className="tw-fixed tw-inset-0 tw-bg-gray-900 tw-bg-opacity-75 tw-flex tw-items-center tw-justify-center tw-p-4 tw-z-50">
              <div className="tw-bg-white tw-rounded-xl tw-shadow-xl tw-max-w-md tw-w-full">
                <div className="tw-px-6 tw-py-4 tw-border-b tw-border-gray-200">
                  <h3 className="tw-text-lg tw-font-semibold tw-text-gray-900">
                    Confirm Delete
                  </h3>
                </div>

                <div className="tw-p-6">
                  <p className="tw-text-gray-700">
                    Are you sure you want to permanently delete the stage <strong>{deleteStage.stage_name}</strong>?
                    This action cannot be undone.
                  </p>

                  <div className="tw-flex tw-space-x-3 tw-pt-6">
                    <button
                      type="button"
                      onClick={() => setDeleteStage(null)}
                      className="tw-flex-1 tw-px-4 tw-py-2 tw-border tw-border-gray-300 tw-text-gray-700 tw-rounded-lg hover:tw-bg-gray-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteStage}
                      className="tw-flex-1 tw-px-4 tw-py-2 tw-bg-red-600 tw-text-white tw-rounded-lg hover:tw-bg-red-700"
                    >
                      Delete Stage
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* EMPLOYEE MODAL (placeholder) */}
          {openEmployeeModel && (
            <EmployeeFormModal
              isOpen={openEmployeeModel}
              onClose={() => setOpenEmployeeModel(false)}
              onSubmit={(formData) => {
                console.log("Employee submit", formData);
                setOpenEmployeeModel(false);
              }}
              editingEmployee={editingEmployee}
              departments={department}
            />
          )}
        </>
      ) : (<AuditLogTable search={search} deptId={deptId} />)}


    </div>
  );
};

export default DepartmentDetails;




const AuditLogTable = ({ deptId, search }) => {
  const [loading, setLoading] = useState(true);
  const [audits, setAudits] = useState([]);
  const [selectedLog, setSelectedLog] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const token = localStorage.getItem("token");

  useEffect(() => {
    fetchAudits();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchAudits = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${backendUrl}/stages/stage-audits/${deptId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setAudits(res.data.data || []);
    } catch (err) {
      console.error("Error fetching audits", err);
    } finally {
      setLoading(false);
    }
  };

  const getActionIcon = (action) => {
    const iconMap = {
      create: Plus,
      update: Edit3,
      delete: Trash2,
      reorder: RefreshCw,
      archive: Archive,
      restore: RotateCcw
    };
    return iconMap[action] || FileText;
  };

  const getActionColor = (action) => {
    const colorMap = {
      create: "tw-bg-emerald-50 tw-text-emerald-700 tw-border-emerald-200",
      update: "tw-bg-blue-50 tw-text-blue-700 tw-border-blue-200",
      delete: "tw-bg-red-50 tw-text-red-700 tw-border-red-200",
      reorder: "tw-bg-purple-50 tw-text-purple-700 tw-border-purple-200",
      archive: "tw-bg-amber-50 tw-text-amber-700 tw-border-amber-200",
      restore: "tw-bg-teal-50 tw-text-teal-700 tw-border-teal-200"
    };
    return colorMap[action] || "tw-bg-gray-50 tw-text-gray-700 tw-border-gray-200";
  };

  const formatChanges = (changes) => {
    const { before, after } = changes;

    // Handle different types of changes
    if (before.order !== undefined && after.order !== undefined) {
      return {
        type: "Order Change",
        description: `Position ${before.order} → ${after.order}`,
        hasChange: true
      };
    }

    if (before.stage_name && after.stage_name) {
      return {
        type: "Name Change",
        description: `"${before.stage_name}" → "${after.stage_name}"`,
        hasChange: true
      };
    }

    if (before.status && after.status) {
      return {
        type: "Status Change",
        description: `${before.status} → ${after.status}`,
        hasChange: true
      };
    }

    if (before.tags !== undefined && after.tags !== undefined) {
      return {
        type: "Tags Update",
        description: `[${before.tags.join(", ")}] → [${after.tags.join(", ")}]`,
        hasChange: true
      };
    }

    if (Object.keys(before).length === 0) {
      return {
        type: "Creation",
        description: "New stage created",
        hasChange: false
      };
    }

    return {
      type: "Update",
      description: "Fields modified",
      hasChange: true
    };
  };

  const filteredData = useMemo(() => {
    if (!search?.trim()) return audits;
    const term = search.toLowerCase();
    return audits.filter((item) => {
      return (
        item.stage_name.toLowerCase().includes(term) ||
        item.department_name.toLowerCase().includes(term) ||
        item.action.toLowerCase().includes(term) ||
        item.changed_by_name.toLowerCase().includes(term)
      );
    });
  }, [search, audits]);

  const showDetails = (log) => {
    setSelectedLog(log);
    setShowModal(true);
  };

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = Math.floor((now - date) / (1000 * 60 * 60));

    if (diffInHours < 1) {
      return "Just now";
    } else if (diffInHours < 24) {
      return `${diffInHours}h ago`;
    } else if (diffInHours < 48) {
      return "Yesterday";
    } else {
      return formatUTCByCountryCode(date);
    }
  };

  if (loading) {
    return (
      <div className="tw-bg-white tw-rounded-2xl tw-shadow-sm tw-border tw-border-gray-100 tw-p-8">
        <div className="tw-flex tw-items-center tw-justify-center tw-py-12">
          <div className="tw-relative">
            <div className="tw-w-12 tw-h-12 tw-border-4 tw-border-gray-200 tw-rounded-full"></div>
            <div className="tw-w-12 tw-h-12 tw-border-4 tw-border-blue-500 tw-border-t-transparent tw-rounded-full tw-animate-spin tw-absolute tw-top-0 tw-left-0"></div>
          </div>
          <span className="tw-ml-4 tw-text-gray-600 tw-font-medium">Loading audit logs...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="tw-bg-white tw-rounded-2xl tw-shadow-sm tw-border tw-border-gray-100 tw-overflow-hidden">
      {/* Header */}
      <div className="tw-bg-gradient-to-r tw-from-gray-50 tw-to-gray-100/50 tw-px-6 tw-py-5 tw-border-b tw-border-gray-200">
        <div className="tw-flex tw-items-center tw-justify-between">
          <div className="tw-flex tw-items-center tw-space-x-3">
            <div className="tw-p-2 tw-bg-blue-100 tw-rounded-lg">
              <Activity className="tw-h-5 tw-w-5 tw-text-blue-600" />
            </div>
            <div>
              <h3 className="tw-text-lg tw-font-semibold tw-text-gray-900">
                Audit Trail
              </h3>
              <p className="tw-text-sm tw-text-gray-500 tw-mt-0.5">
                Track all stage modifications and changes
              </p>
            </div>
          </div>
          <div className="tw-flex tw-items-center tw-space-x-2">
            <div className="tw-bg-white tw-px-3 tw-py-1.5 tw-rounded-lg tw-border tw-border-gray-200">
              <span className="tw-text-sm tw-font-medium tw-text-gray-600">
                {filteredData.length} records
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Table Content */}
      <div className="tw-overflow-hidden">
        {filteredData.length > 0 ? (
          <div className="tw-divide-y tw-divide-gray-100">
            {filteredData.map((log, index) => {
              const IconComponent = getActionIcon(log.action);
              const changeInfo = formatChanges(log.changes);

              return (
                <div
                  key={`${log.stage_id}-${log.timestamp}-${index}`}
                  className="tw-group tw-px-6 tw-py-4 hover:tw-bg-gray-50/50 tw-transition-all tw-duration-200 tw-cursor-pointer"
                  onClick={() => showDetails(log)}
                >
                  <div className="tw-flex tw-items-center tw-justify-between">
                    <div className="tw-flex tw-items-start tw-space-x-4 tw-flex-1">
                      {/* Action Icon */}
                      <div className="tw-flex-shrink-0 tw-mt-1">
                        <div className={`tw-p-2.5 tw-rounded-xl tw-border ${getActionColor(log.action)}`}>
                          <IconComponent className="tw-h-4 tw-w-4" />
                        </div>
                      </div>

                      {/* Main Content */}
                      <div className="tw-flex-1 tw-min-w-0">
                        <div className="tw-flex tw-items-center tw-space-x-3 tw-mb-2">
                          <h4 className="tw-font-semibold tw-text-gray-900 tw-truncate">
                            {log.stage_name}
                          </h4>
                          <span className={`tw-inline-flex tw-px-2.5 tw-py-0.5 tw-text-xs tw-font-medium tw-rounded-full tw-border ${getActionColor(log.action)}`}>
                            {log.action}
                          </span>
                          {changeInfo.hasChange && (
                            <div className="tw-flex tw-items-center tw-text-xs tw-text-gray-500">
                              <ArrowRight className="tw-h-3 tw-w-3 tw-mx-1" />
                              <span>{changeInfo.type}</span>
                            </div>
                          )}
                        </div>

                        <div className="tw-flex tw-flex-wrap tw-items-center tw-gap-4 tw-text-sm tw-text-gray-600">
                          <div className="tw-flex tw-items-center tw-space-x-2">
                            <User className="tw-h-4 tw-w-4 tw-text-gray-400" />
                            <span className="tw-font-medium">{log.changed_by_name}</span>
                          </div>

                          <div className="tw-flex tw-items-center tw-space-x-2">
                            <Clock className="tw-h-4 tw-w-4 tw-text-gray-400" />
                            <span className="text-xs">{formatTimestamp(log.timestamp)}</span>
                          </div>

                          <div className="tw-flex tw-items-center tw-space-x-2">
                            <GitBranch className="tw-h-4 tw-w-4 tw-text-gray-400" />
                            <span className="tw-truncate tw-max-w-40">{log.department_name}</span>
                          </div>
                        </div>

                        {changeInfo.description && (
                          <div className="tw-mt-2 tw-text-sm tw-text-gray-700 tw-bg-gray-50 tw-px-3 tw-py-1.5 tw-rounded-lg tw-inline-block">
                            {changeInfo.description}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* View Details Button */}
                    <div className="tw-flex-shrink-0 tw-ml-4">
                      <div className="tw-opacity-0 group-hover:tw-opacity-100 tw-transition-opacity tw-duration-200">
                        <button className="tw-inline-flex tw-items-center tw-px-3 tw-py-1.5 tw-text-xs tw-font-medium tw-text-blue-600 tw-bg-blue-50 tw-border tw-border-blue-200 tw-rounded-lg hover:tw-bg-blue-100 tw-transition-colors">
                          <Eye className="tw-h-3 tw-w-3 tw-mr-1" />
                          Details
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="tw-px-6 tw-py-16 tw-text-center">
            <div className="tw-mx-auto tw-w-16 tw-h-16 tw-bg-gray-100 tw-rounded-full tw-flex tw-items-center tw-justify-center tw-mb-4">
              <Activity className="tw-h-8 tw-w-8 tw-text-gray-400" />
            </div>
            <h3 className="tw-text-lg tw-font-medium tw-text-gray-900 tw-mb-2">
              No audit logs found
            </h3>
            <p className="tw-text-gray-500 tw-max-w-sm tw-mx-auto">
              {search?.trim()
                ? "No records match your search criteria. Try adjusting your search terms."
                : "No activity has been recorded for this department yet."}
            </p>
          </div>
        )}
      </div>

      {/* Details Modal */}
      {showModal && selectedLog && (
        <div className="tw-fixed tw-inset-0 tw-bg-black/50 tw-backdrop-blur-sm tw-flex tw-items-center tw-justify-center tw-z-100 tw-p-4">
          <div className="tw-bg-white tw-rounded-2xl tw-shadow-2xl tw-max-w-3xl tw-w-full tw-max-h-[70vh] tw-overflow-hidden">
            {/* Modal Header */}
            <div className="tw-bg-gradient-to-r tw-from-gray-50 tw-to-gray-100/50 tw-px-6 tw-py-5 tw-border-b tw-border-gray-200">
              <div className="tw-flex tw-items-center tw-justify-between">
                <div className="tw-flex tw-items-center tw-space-x-3">
                  <div className={`tw-p-2.5 tw-rounded-xl tw-border ${getActionColor(selectedLog.action)}`}>
                    {React.createElement(getActionIcon(selectedLog.action), { className: "tw-h-5 tw-w-5" })}
                  </div>
                  <div>
                    <h3 className="tw-text-lg tw-font-semibold tw-text-gray-900">
                      Audit Log Details
                    </h3>
                    <p className="tw-text-sm tw-text-gray-600 tw-mt-0.5">
                      {selectedLog.stage_name} - {selectedLog.action}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowModal(false)}
                  className="tw-p-2 tw-text-gray-400 hover:tw-text-gray-600 tw-bg-white tw-rounded-lg tw-border tw-border-gray-200 hover:tw-bg-gray-50 tw-transition-colors"
                >
                  <X className="tw-h-5 tw-w-5" />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="tw-p-6 tw-overflow-y-auto tw-max-h-[calc(90vh-120px)]">
              <div className="tw-space-y-6">
                {/* Basic Information */}
                <div className="tw-grid tw-grid-cols-1 md:tw-grid-cols-2 tw-gap-6">
                  <div className="tw-space-y-4">
                    <div>
                      <label className="tw-text-sm tw-font-medium tw-text-gray-500 tw-uppercase tw-tracking-wider">
                        Stage Information
                      </label>
                      <div className="tw-mt-2 tw-space-y-2">
                        <p className="tw-text-sm">
                          <span className="tw-font-medium tw-text-gray-700">Name:</span> {selectedLog.stage_name}
                        </p>
                        <p className="tw-text-sm">
                          <span className="tw-font-medium tw-text-gray-700">ID:</span>
                          <code className="tw-ml-2 tw-px-2 tw-py-1 tw-bg-gray-100 tw-rounded tw-text-xs tw-font-mono">
                            {selectedLog.stage_id}
                          </code>
                        </p>
                        <p className="tw-text-sm">
                          <span className="tw-font-medium tw-text-gray-700">Department:</span> {selectedLog.department_name}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="tw-space-y-4">
                    <div>
                      <label className="tw-text-sm tw-font-medium tw-text-gray-500 tw-uppercase tw-tracking-wider">
                        Change Details
                      </label>
                      <div className="tw-mt-2 tw-space-y-2">
                        <p className="tw-text-sm">
                          <span className="tw-font-medium tw-text-gray-700">Action:</span>
                          <span className={`tw-ml-2 tw-inline-flex tw-px-2 tw-py-1 tw-text-xs tw-font-medium tw-rounded-full tw-border ${getActionColor(selectedLog.action)}`}>
                            {selectedLog.action}
                          </span>
                        </p>
                        <p className="tw-text-sm">
                          <span className="tw-font-medium tw-text-gray-700">Changed by:</span> {selectedLog.changed_by_name}
                        </p>
                        <p className="tw-text-sm">
                          <span className="tw-font-medium tw-text-gray-700">Timestamp:</span> {formatUTCByCountryCode(selectedLog.timestamp)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Changes Section */}
                <div>
                  <label className="tw-text-sm tw-font-medium tw-text-gray-500 tw-uppercase tw-tracking-wider tw-mb-3 tw-block">
                    Changes Made
                  </label>
                  <div className="tw-bg-gray-50 tw-rounded-xl tw-p-4">
                    {Object.keys(selectedLog.changes.before).length > 0 ? (
                      <div className="tw-grid tw-grid-cols-1 md:tw-grid-cols-2 tw-gap-4">
                        <div className="tw-space-y-2">
                          <h4 className="tw-text-sm tw-font-medium tw-text-red-600 tw-flex tw-items-center">
                            <div className="tw-w-2 tw-h-2 tw-bg-red-500 tw-rounded-full tw-mr-2"></div>
                            Before
                          </h4>
                          <pre className="tw-text-xs tw-bg-red-50 tw-border tw-border-red-200 tw-rounded-lg tw-p-3 tw-overflow-x-auto tw-font-mono">
                            {JSON.stringify(selectedLog.changes.before, null, 2)}
                          </pre>
                        </div>
                        <div className="tw-space-y-2">
                          <h4 className="tw-text-sm tw-font-medium tw-text-green-600 tw-flex tw-items-center">
                            <div className="tw-w-2 tw-h-2 tw-bg-green-500 tw-rounded-full tw-mr-2"></div>
                            After
                          </h4>
                          <pre className="tw-text-xs tw-bg-green-50 tw-border tw-border-green-200 tw-rounded-lg tw-p-3 tw-overflow-x-auto tw-font-mono">
                            {JSON.stringify(selectedLog.changes.after, null, 2)}
                          </pre>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <h4 className="tw-text-sm tw-font-medium tw-text-green-600 tw-flex tw-items-center tw-mb-2">
                          <div className="tw-w-2 tw-h-2 tw-bg-green-500 tw-rounded-full tw-mr-2"></div>
                          Created
                        </h4>
                        <pre className="tw-text-xs tw-bg-green-50 tw-border tw-border-green-200 tw-rounded-lg tw-p-3 tw-overflow-x-auto tw-font-mono">
                          {JSON.stringify(selectedLog.changes.after, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>

                {/* Meta Information */}
                {/* <div>
                  <label className="tw-text-sm tw-font-medium tw-text-gray-500 tw-uppercase tw-tracking-wider tw-mb-3 tw-block">
                    Meta Information
                  </label>
                  <div className="tw-bg-gray-50 tw-rounded-xl tw-p-4">
                    <div className="tw-grid tw-grid-cols-1 md:tw-grid-cols-2 tw-gap-4 tw-text-sm">
                      <div>
                        <span className="tw-font-medium tw-text-gray-700">Source:</span>
                        <span className="tw-ml-2 tw-px-2 tw-py-1 tw-bg-blue-100 tw-text-blue-800 tw-rounded tw-text-xs tw-font-medium">
                          {selectedLog.meta.source}
                        </span>
                      </div>
                      <div>
                        <span className="tw-font-medium tw-text-gray-700">IP Address:</span>
                        <code className="tw-ml-2 tw-px-2 tw-py-1 tw-bg-gray-200 tw-rounded tw-text-xs tw-font-mono">
                          {selectedLog.meta.ip_address}
                        </code>
                      </div>
                      <div className="md:tw-col-span-2">
                        <span className="tw-font-medium tw-text-gray-700">User Agent:</span>
                        <div className="tw-mt-1 tw-text-xs tw-text-gray-600 tw-bg-gray-100 tw-p-2 tw-rounded tw-font-mono tw-break-all">
                          {selectedLog.meta.user_agent}
                        </div>
                      </div>
                      {selectedLog.meta.reason && (
                        <div className="md:tw-col-span-2">
                          <span className="tw-font-medium tw-text-gray-700">Reason:</span>
                          <span className="tw-ml-2 tw-text-gray-600">{selectedLog.meta.reason}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div> */}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="tw-px-6 tw-py-4 tw-bg-gray-50 tw-border-t tw-border-gray-200 tw-flex tw-justify-end">
              <button
                onClick={() => setShowModal(false)}
                className="tw-px-4 tw-py-2 tw-bg-white tw-text-gray-700 tw-border tw-border-gray-300 tw-rounded-lg hover:tw-bg-gray-50 tw-transition-colors tw-font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};








