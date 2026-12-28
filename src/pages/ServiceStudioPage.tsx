import { useAdmin } from '../adminContext'
import {
  ArrowLeft,
  CheckCircle2,
  Cloud,
  Eye,
  LockKeyhole,
  Redo2,
  RotateCcw,
  Image as ImageIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  updateStudioLiveContent,
  createStudioDraft,
  fetchServiceStudio,
  publishServiceStudio,
  saveStudioSections,
  setStudioCustomerRuntime,
  validateServiceStudio,
} from "../api/serviceStudio";
import { uploadImage } from "../api/uploads";
import { fetchServiceCategories } from "../api/serviceCategories";
import { StudioCardPhoto } from "../components/services/ServiceCardPhoto";
import { StudioPanelControls, StudioWorkspace } from "../components/services/studio/StudioWorkspace";
import { useStudioPanels } from "../components/services/studio/useStudioPanels";
import { OfferingsBuilder } from "../components/services/studio/OfferingsBuilder";
import { OfferingsInspector } from "../components/services/studio/OfferingsInspector";
import { PricingStudio } from "../components/services/studio/PricingStudio";
import {
  ContentBlockInspector,
  CustomerExperiencePreview,
  CustomerPageComposer,
} from "../components/services/studio/ContentComposer";
import {
  BookingInputInspector as BookingInputInspectorBase,
  BookingInputsBuilder,
} from "../components/services/studio/BookingInputsBuilder";
import { BookingInputTemporalSettings } from "../components/services/studio/BookingInputTemporalSettings";
import {
  ProviderCoverageEditor,
  ProviderCoverageInspector,
} from "../components/services/studio/ProviderCoverageEditor";
import {
  TrackingDesigner,
  TrackingInspector,
  WorkflowBuilder,
  WorkflowInspector,
} from "../components/services/studio/WorkflowBuilder";
import {
  ProviderExperiencePreview,
  ProviderJobBriefBuilder,
  ProviderJobBriefInspector,
} from "../components/services/studio/ProviderJobBriefStudio";
import {
  NotificationInspector,
  NotificationsStudio,
} from "../components/services/studio/NotificationsStudio";
import { ReleaseStudio } from "../components/services/studio/ReleaseStudio";
import type { StudioEntitySelection } from "../components/services/studio/studioHelpers";
import { showToast } from "../components/Toast";
import { RichTextEditor } from "../components/ui/RichTextEditor";
import { Modal } from "../components/ui/Modal";
import { AdminImageUploadControl } from "../components/products/AdminImageUploadControl";
import type {
  ServiceBlueprint,
  ServiceBlueprintBasics,
  ServiceCategory,
  ServiceFulfillmentTemplate,
  ServiceReleaseReadiness,
  ServiceStudioSections,
  ServiceStudioValidationIssue,
} from "../types";

type SaveState = "saved" | "unsaved" | "saving" | "failed";
type ActiveSection =
  | "basics"
  | "offerings"
  | "pricing"
  | "bookingInputs"
  | "customerPage"
  | "providerCoverage"
  | "workflow"
  | "tracking"
  | "jobBrief"
  | "notifications"
  | "customerPreview"
  | "providerPreview"
  | "validation"
  | "publish";
const FULFILLMENT_OPTIONS: Array<{
  value: ServiceFulfillmentTemplate;
  label: string;
  description: string;
}> = [
  {
    value: "HOME_VISIT",
    label: "Home Visit",
    description: "Work is completed at the customer location.",
  },
  {
    value: "REMOTE_DIGITAL",
    label: "Remote / Digital",
    description: "Remote assistance or digital delivery intent.",
  },
  {
    value: "PICKUP_WORKSHOP_RETURN",
    label: "Pickup → Workshop → Return",
    description: "Pickup, workshop work, then return delivery intent.",
  },
  {
    value: "WORKSHOP_TO_CUSTOMER",
    label: "Workshop Production → Customer",
    description: "Workshop production followed by customer delivery.",
  },
  {
    value: "CUSTOM",
    label: "Custom",
    description: "Declarative intent for a future custom template.",
  },
];

function BookingInputInspector(
  props: Parameters<typeof BookingInputInspectorBase>[0],
) {
  return (
    <>
      <BookingInputInspectorBase {...props} />
      <BookingInputTemporalSettings
        field={props.field}
        onChange={props.onChange}
      />
    </>
  );
}

function saveLabel(state: SaveState) {
  return state === "saving"
    ? "Saving…"
    : state === "unsaved"
      ? "Unsaved changes"
      : state === "failed"
        ? "Save failed"
        : "Saved just now";
}

export function ServiceStudioPage() {
  const { can } = useAdmin()
  const { serviceId = "" } = useParams();
  const navigate = useNavigate();
  const [blueprint, setBlueprint] = useState<ServiceBlueprint | null>(null);
  const [sections, setSections] = useState<ServiceStudioSections | null>(null);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [activeSection, setActiveSection] = useState<ActiveSection>("basics");
  const [panels, setPanels] = useStudioPanels();
  const [selected, setSelected] = useState<StudioEntitySelection>(null);
  const [selectedContentId, setSelectedContentId] = useState<string | null>(
    null,
  );
  const [selectedBookingInputId, setSelectedBookingInputId] = useState<
    string | null
  >(null);
  const [selectedWorkflowNodeId, setSelectedWorkflowNodeId] = useState<
    string | null
  >(null);
  const [trackingAudience, setTrackingAudience] = useState<
    "customer" | "provider" | "admin"
  >("customer");
  const [selectedTrackingNodeId, setSelectedTrackingNodeId] = useState<
    string | null
  >(null);
  const [selectedJobBriefId, setSelectedJobBriefId] = useState<string | null>(
    null,
  );
  const [selectedNotificationId, setSelectedNotificationId] = useState<
    string | null
  >(null);
  const [customerRuntime, setCustomerRuntime] = useState<
    "LEGACY" | "STUDIO_V1"
  >("LEGACY");
  const [customerRuntimeVersionId, setCustomerRuntimeVersionId] = useState<
    string | null
  >(null);
  const [runtimeSaving, setRuntimeSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [publishing, setPublishing] = useState(false);
  const [publishedSuccess, setPublishedSuccess] = useState<{
    id: string;
    version: number;
  } | null>(null);
  const [validating, setValidating] = useState(false);
  const [validation, setValidation] = useState<ServiceReleaseReadiness | null>(
    null,
  );
  const formRef = useRef<ServiceStudioSections | null>(null);
  const revisionRef = useRef(0);
  const changeCounterRef = useRef(0);
  const savedCounterRef = useRef(0);
  const savingRef = useRef(false);
  const reconcileOnFailureRef = useRef(false);
  const persistRef = useRef<() => Promise<void>>(async () => {});
  const loadRef = useRef<() => Promise<void>>(async () => {});

  const load = useCallback(async () => {
    if (!serviceId) return;
    setLoading(true);
    setError("");
    try {
      const [studioResult, categoryResult] = await Promise.all([
        fetchServiceStudio(serviceId),
        fetchServiceCategories(),
      ]);
      const next = studioResult.data.blueprint;
      setBlueprint(next);
      setSections(next.sections);
      formRef.current = next.sections;
      revisionRef.current = next.revision;
      setCustomerRuntime(
        studioResult.data.service.customerExperienceRuntime || "LEGACY",
      );
      setCustomerRuntimeVersionId(
        studioResult.data.service.customerExperienceVersionId || null,
      );
      changeCounterRef.current = 0;
      savedCounterRef.current = 0;
      reconcileOnFailureRef.current = false;
      setCategories(categoryResult.data.items);
      setSaveState("saved");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not load Service Studio",
      );
    } finally {
      setLoading(false);
    }
  }, [serviceId]);
  loadRef.current = load;
  useEffect(() => {
    void load();
  }, [load]);

  const persistLatest = useCallback(async () => {
    if (
      !serviceId ||
      !formRef.current ||
      savingRef.current ||
      changeCounterRef.current === savedCounterRef.current
    )
      return;
    const savingChange = changeCounterRef.current;
    const payload = formRef.current;
    const invalidPrice = payload.offerings.categories.flatMap(c => c.subServices)
      .flatMap(sub => sub.optionGroups).flatMap(group => group.options)
      .find(({ priceEffect: p }) => p.type !== 'INCLUDED' && p.regularAmountMinor != null && p.amountMinor > p.regularAmountMinor);
    if (invalidPrice) {
      setSaveState('failed');
      setError(`Check ${invalidPrice.title}. Selling price cannot exceed MRP.`);
      return;
    }
    savingRef.current = true;
    setSaveState("saving");
    try {
      const result = await saveStudioSections(
        serviceId,
        payload,
        revisionRef.current,
      );
      revisionRef.current = result.data.revision;
      savedCounterRef.current = savingChange;
      setBlueprint(result.data);
      if (changeCounterRef.current === savingChange) {
        setSections(result.data.sections);
        formRef.current = result.data.sections;
      }
      reconcileOnFailureRef.current = false;
      setSaveState(
        changeCounterRef.current === savingChange ? "saved" : "unsaved",
      );
      if (changeCounterRef.current !== savedCounterRef.current)
        window.setTimeout(() => void persistRef.current(), 120);
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : "Draft save failed";
      setSaveState("failed");
      setError(message);
      showToast(message, "error");
      if (reconcileOnFailureRef.current) void loadRef.current();
    } finally {
      savingRef.current = false;
    }
  }, [serviceId]);
  persistRef.current = persistLatest;
  useEffect(() => {
    if (!sections || changeCounterRef.current === savedCounterRef.current)
      return undefined;
    const timer = window.setTimeout(() => void persistRef.current(), 800);
    return () => window.clearTimeout(timer);
  }, [sections]);

  function changeSections(
    update: (current: ServiceStudioSections) => ServiceStudioSections,
    reconcileOnFailure = false,
  ) {
    setSections((current) => {
      if (!current) return current;
      const next = update(current);
      formRef.current = next;
      changeCounterRef.current += 1;
      reconcileOnFailureRef.current ||= reconcileOnFailure;
      setSaveState("unsaved");
      setValidation(null);
      setError("");
      return next;
    });
  }

  async function handleValidate() {
    setValidating(true);
    try {
      const result = await validateServiceStudio(serviceId);
      setValidation(result.data);
      showToast(
        result.data.ready
          ? "Draft is ready to publish"
          : "Validation found blocking issues",
        result.data.ready ? "success" : "warning",
      );
      return result.data;
    } catch (caught) {
      showToast(
        caught instanceof Error ? caught.message : "Validation failed",
        "error",
      );
      return null;
    } finally {
      setValidating(false);
    }
  }

  async function handleLiveContent() {
    setRuntimeSaving(true);
    try {
      await persistLatest();
      if (
        savingRef.current ||
        changeCounterRef.current !== savedCounterRef.current
      )
        throw new Error(
          "Wait for your draft to finish saving, then try again.",
        );
      const result = await updateStudioLiveContent(
        serviceId,
        revisionRef.current,
      );
      showToast(
        `Live content updated on v${result.data.versionNumber}. Existing bookings are preserved.`,
        "success",
      );
    } catch (caught) {
      showToast(
        caught instanceof Error ? caught.message : "Live update failed",
        "error",
      );
    } finally {
      setRuntimeSaving(false);
    }
  }

  async function handlePublish(
    releaseNote = "",
    idempotencyKey: string = crypto.randomUUID(),
  ) {
    if (!blueprint) return false;
    setPublishing(true);
    try {
      await persistLatest();
      if (savingRef.current || changeCounterRef.current !== savedCounterRef.current)
        throw new Error("Resolve any draft errors and wait for changes to save before publishing.");
      const result = await publishServiceStudio(serviceId, {
        expectedRevision: revisionRef.current,
        idempotencyKey,
        releaseNote,
      });
      const next = result.data.blueprint;
      revisionRef.current = next.revision;
      setBlueprint(next);
      setSections(next.sections);
      formRef.current = next.sections;
      setValidation(null);
      setSaveState("saved");
      setPublishedSuccess({
        id: result.data.publishedVersion.id,
        version: result.data.publishedVersion.versionNumber,
      });
      showToast(
        `Immutable Studio v${result.data.publishedVersion.versionNumber} published. Activation is separate.`,
        "success",
      );
      return true;
    } catch (caught) {
      showToast(
        caught instanceof Error ? caught.message : "Publish failed",
        "error",
      );
      return false;
    } finally {
      setPublishing(false);
    }
  }

  async function handleRuntime(
    mode: "LEGACY" | "STUDIO_V1",
    publishedVersionId?: string,
  ) {
    if (!blueprint) return false;
    setRuntimeSaving(true);
    try {
      const versionId =
        publishedVersionId || blueprint.basePublishedVersionId || undefined;
      const result = await setStudioCustomerRuntime(serviceId, {
        mode,
        ...(mode === "STUDIO_V1" && versionId
          ? { publishedVersionId: versionId }
          : {}),
      });
      setCustomerRuntime(result.data.mode);
      setCustomerRuntimeVersionId(result.data.publishedVersionId);
      showToast(
        mode === "LEGACY"
          ? "Customer app returned to the legacy experience"
          : `Published Studio v${result.data.versionNumber} activated for customers`,
      );
      return true;
    } catch (caught) {
      showToast(
        caught instanceof Error
          ? caught.message
          : "Customer runtime update failed",
        "error",
      );
      return false;
    } finally {
      setRuntimeSaving(false);
    }
  }

  if (loading)
    return (
      <div className="studio-page studio-page-state">
        <span className="studio-spinner" /> Loading Service Studio…
      </div>
    );
  if (!blueprint || !sections)
    return (
      <div className="studio-page studio-page-state">
        <h1>Service Studio unavailable</h1>
        <p>{error || "Studio setup has not been created for this service."}</p>
        <div className="studio-state-actions">
          <button
            className="btn btn-primary"
            type="button"
            onClick={async () => {
              try {
                await createStudioDraft(serviceId);
                await load();
              } catch (caught) {
                showToast(
                  caught instanceof Error
                    ? caught.message
                    : "Could not create draft",
                  "error",
                );
              }
            }}
          >
            Create Studio Draft
          </button>
          <Link className="btn btn-ghost" to="/services">
            Back to Services
          </Link>
        </div>
      </div>
    );

  function navigateSection(next: ActiveSection, entityId?: string) {
    setActiveSection(next);
    if (
      (next === "offerings" ||
        next === "pricing" ||
        next === "providerCoverage") &&
      entityId
    ) {
      const category = sections!.offerings.categories.find(
        (item) => item.id === entityId,
      );
      const subService = sections!.offerings.categories
        .flatMap((item) => item.subServices)
        .find((item) => item.id === entityId);
      const group = sections!.offerings.categories
        .flatMap((item) => item.subServices)
        .flatMap((item) => item.optionGroups)
        .find((item) => item.id === entityId);
      const option = sections!.offerings.categories
        .flatMap((item) => item.subServices)
        .flatMap((item) => item.optionGroups)
        .flatMap((item) => item.options)
        .find((item) => item.id === entityId);
      if (category) setSelected({ type: "category", id: entityId });
      else if (subService) setSelected({ type: "subService", id: entityId });
      else if (group) setSelected({ type: "group", id: entityId });
      else if (option) setSelected({ type: "option", id: entityId });
    }
    if (next === "workflow")
      setSelectedWorkflowNodeId(
        entityId ||
          sections!.workflow.initialRuntimeNodeId ||
          sections!.workflow.nodes[0]?.id ||
          null,
      );
    else if (next === "tracking")
      setSelectedTrackingNodeId(
        entityId ||
          sections!.tracking.audiences.customer.find((item) => item.visible)
            ?.nodeId ||
          null,
      );
    else if (next === "bookingInputs")
      setSelectedBookingInputId(
        entityId || sections!.bookingInputs.fields[0]?.id || null,
      );
    else if (next === "jobBrief")
      setSelectedJobBriefId(
        entityId || sections!.jobBrief.sections[0]?.id || null,
      );
    else if (next === "notifications")
      setSelectedNotificationId(
        entityId || sections!.notifications.definitions[0]?.id || null,
      );
    else if (next === "customerPage")
      setSelectedContentId(
        entityId || sections!.customerPage.blocks[0]?.id || null,
      );
    if (
      next !== "offerings" &&
      next !== "pricing" &&
      next !== "providerCoverage"
    )
      setSelected(null);
  }

  function acceptBlueprint(next: ServiceBlueprint) {
    revisionRef.current = next.revision;
    setBlueprint(next);
    setSections(next.sections);
    formRef.current = next.sections;
    changeCounterRef.current = 0;
    savedCounterRef.current = 0;
    setSaveState("saved");
    setValidation(null);
  }

  const basics = sections.basics;
  return (
    <div className="studio-page">
      <header className="studio-header">
        <div className="studio-header-start">
          <button
            className="studio-back"
            type="button"
            onClick={() => navigate("/services")}
          >
            <ArrowLeft size={18} /> Back to Services
          </button>
          <StudioPanelControls panels={panels} onChange={setPanels} />
        </div>
        <div className="studio-title-block">
          <h1 title={basics.name}>{basics.name || "Untitled service"}</h1>
          <div className="studio-version-line">
            <span>Draft v{blueprint.versionNumber}</span>
            {blueprint.publishedVersionNumber ? (
              <span>Published v{blueprint.publishedVersionNumber}</span>
            ) : null}
            <span className={`studio-save-state is-${saveState}`}>
              <Cloud size={14} /> {saveLabel(saveState)}
            </span>
          </div>
        </div>
        <div className="studio-header-actions">
          {customerRuntime === "STUDIO_V1" ? (
            <button
              className="btn btn-ghost"
              type="button"
              disabled={runtimeSaving || publishing || saveState === "saving"}
              title="Update page text, media and card order on the current live version. Pricing and workflow changes require Publish."
              hidden={!can('services.publish')} onClick={() => void handleLiveContent()}
            >
              {runtimeSaving ? "Updating…" : "Update live content"}
            </button>
          ) : null}
          <button
            className="btn btn-ghost"
            type="button"
            disabled
            title="Undo history is not enabled"
          >
            <RotateCcw size={16} /> Undo
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            disabled
            title="Redo history is not enabled"
          >
            <Redo2 size={16} /> Redo
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => setActiveSection("customerPreview")}
          >
            <Eye size={16} /> Preview
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            disabled={saveState !== "saved"}
            onClick={() => setActiveSection("validation")}
          >
            Validate
          </button>
          <button
            className="btn btn-primary"
            type="button"
            disabled={saveState !== "saved"}
            hidden={!can('services.publish')} onClick={() => setActiveSection("publish")}
          >
            Publish
          </button>
        </div>
      </header>
      <StudioWorkspace section={activeSection} panels={panels}>
        <StudioNav
          active={activeSection}
          readiness={validation}
          basicsValid={Boolean(basics.name.trim())}
          offeringsValid={sections.offerings.categories.length > 0}
          bookingInputsValid={sections.bookingInputs.fields.length > 0}
          providerCoverageValid={sections.providerCoverage.configured}
          workflowValid={sections.workflow.configured}
          trackingValid={sections.tracking.configured}
          onChange={(next) => navigateSection(next)}
        />
        <main
          className={`studio-editor ${activeSection === "validation" || activeSection === "publish" ? "is-release" : ""}`}
        >
          {error ? (
            <div className="studio-inline-error" role="alert">
              {error}
            </div>
          ) : null}
          {activeSection === "basics" ? (
            <BasicsEditor
              value={basics}
              categories={categories}
              onChange={(next) =>
                changeSections((current) => ({ ...current, basics: next }))
              }
            />
          ) : null}
          {activeSection === "offerings" ? (
            <OfferingsBuilder
              value={sections.offerings}
              selected={selected}
              onSelect={setSelected}
              onChange={(next, reconcile) =>
                changeSections(
                  (current) => ({ ...current, offerings: next }),
                  reconcile,
                )
              }
            />
          ) : null}
          {activeSection === "pricing" ? (
            <PricingStudio
              serviceId={serviceId}
              sections={sections}
              onSelect={setSelected}
              onChange={(next) => changeSections(() => next)}
            />
          ) : null}
          {activeSection === "bookingInputs" ? (
            <BookingInputsBuilder
              value={sections.bookingInputs}
              selectedId={selectedBookingInputId}
              onSelect={setSelectedBookingInputId}
              onChange={(next, reconcile) =>
                changeSections(
                  (current) => ({ ...current, bookingInputs: next }),
                  reconcile,
                )
              }
            />
          ) : null}
          {activeSection === "customerPage" ? (
            <CustomerPageComposer
              serviceId={serviceId}
              sections={sections}
              selectedId={selectedContentId}
              onSelect={setSelectedContentId}
              onChange={(next, reconcile) =>
                changeSections(
                  (current) => ({ ...current, customerPage: next }),
                  reconcile,
                )
              }
            />
          ) : null}
          {activeSection === "providerCoverage" ? (
            <ProviderCoverageEditor
              serviceId={serviceId}
              serviceName={basics.name}
              offerings={sections.offerings}
              value={sections.providerCoverage}
              onChange={(next) =>
                changeSections((current) => ({
                  ...current,
                  providerCoverage: next,
                }))
              }
            />
          ) : null}
          {activeSection === "workflow" ? (
            <WorkflowBuilder
              serviceId={serviceId}
              coverageMode={sections.providerCoverage.coverageMode}
              fulfillmentTemplate={basics.fulfillmentTemplate}
              value={sections.workflow}
              tracking={sections.tracking}
              selectedNodeId={selectedWorkflowNodeId}
              onSelect={setSelectedWorkflowNodeId}
              onChange={(workflow, tracking) =>
                changeSections((current) => ({
                  ...current,
                  workflow,
                  tracking: tracking || current.tracking,
                }))
              }
            />
          ) : null}
          {activeSection === "tracking" ? (
            <TrackingDesigner
              workflow={sections.workflow}
              value={sections.tracking}
              audience={trackingAudience}
              selectedNodeId={selectedTrackingNodeId}
              onAudience={setTrackingAudience}
              onSelect={setSelectedTrackingNodeId}
              onChange={(tracking) =>
                changeSections((current) => ({ ...current, tracking }))
              }
            />
          ) : null}
          {activeSection === "jobBrief" ? (
            <ProviderJobBriefBuilder
              value={sections.jobBrief}
              selectedId={selectedJobBriefId}
              onSelect={setSelectedJobBriefId}
              onChange={(jobBrief) =>
                changeSections((current) => ({ ...current, jobBrief }))
              }
            />
          ) : null}
          {activeSection === "notifications" ? (
            <NotificationsStudio
              value={sections.notifications}
              workflow={sections.workflow}
              selectedId={selectedNotificationId}
              onSelect={setSelectedNotificationId}
              onChange={(notifications) =>
                changeSections((current) => ({ ...current, notifications }))
              }
            />
          ) : null}
          {activeSection === "customerPreview" ? (
            <CustomerExperiencePreview
              serviceId={serviceId}
              sections={sections}
              onChange={(next) =>
                changeSections((current) => ({
                  ...current,
                  customerPage: next,
                }))
              }
            />
          ) : null}
          {activeSection === "providerPreview" ? (
            <ProviderExperiencePreview sections={sections} />
          ) : null}
          {activeSection === "validation" || activeSection === "publish" ? (
            <ReleaseStudio
              mode={can('services.publish') ? activeSection : 'validation'}
              serviceId={serviceId}
              blueprint={blueprint}
              readiness={validation}
              validating={validating}
              publishing={publishing}
              runtime={customerRuntime}
              activeVersionId={customerRuntimeVersionId}
              onValidate={handleValidate}
              onNavigate={(section, entityId) =>
                navigateSection(section as ActiveSection, entityId)
              }
              onPublish={handlePublish}
              onActivate={(versionId) => handleRuntime("STUDIO_V1", versionId)}
              onBlueprint={acceptBlueprint}
            />
          ) : null}
        </main>
        <aside
          id="studio-inspector"
          className={`studio-inspector ${activeSection === "validation" || activeSection === "publish" ? "is-release" : ""}`}
        >
          {activeSection === "validation" || activeSection === "publish" ? (
            <ReleaseInspector
              blueprint={blueprint}
              readiness={validation}
              runtime={customerRuntime}
            />
          ) : activeSection === "basics" ? (
            <BasicsInspector blueprint={blueprint} validation={validation} />
          ) : activeSection === "providerCoverage" ? (
            <ProviderCoverageInspector value={sections.providerCoverage} />
          ) : activeSection === "workflow" ? (
            <WorkflowInspector
              value={sections.workflow}
              selectedNodeId={selectedWorkflowNodeId}
              onSelect={setSelectedWorkflowNodeId}
              onChange={(workflow) =>
                changeSections((current) => ({ ...current, workflow }))
              }
            />
          ) : activeSection === "tracking" ? (
            <TrackingInspector
              workflow={sections.workflow}
              value={sections.tracking}
              audience={trackingAudience}
              selectedNodeId={selectedTrackingNodeId}
              onChange={(tracking) =>
                changeSections((current) => ({ ...current, tracking }))
              }
            />
          ) : activeSection === "jobBrief" ? (
            <ProviderJobBriefInspector
              value={
                sections.jobBrief.sections.find(
                  (item) => item.id === selectedJobBriefId,
                ) || null
              }
              fields={sections.bookingInputs.fields}
              onChange={(jobBlock) =>
                changeSections((current) => ({
                  ...current,
                  jobBrief: {
                    ...current.jobBrief,
                    sections: current.jobBrief.sections.map((item) =>
                      item.id === jobBlock.id ? jobBlock : item,
                    ),
                  },
                }))
              }
              onDelete={() =>
                changeSections((current) => ({
                  ...current,
                  jobBrief: {
                    ...current.jobBrief,
                    sections: current.jobBrief.sections.filter(
                      (item) => item.id !== selectedJobBriefId,
                    ),
                  },
                }))
              }
            />
          ) : activeSection === "notifications" ? (
            <NotificationInspector
              value={
                sections.notifications.definitions.find(
                  (item) => item.id === selectedNotificationId,
                ) || null
              }
              onChange={(definition) =>
                changeSections((current) => ({
                  ...current,
                  notifications: {
                    ...current.notifications,
                    definitions: current.notifications.definitions.map(
                      (item) => (item.id === definition.id ? definition : item),
                    ),
                  },
                }))
              }
            />
          ) : activeSection === "bookingInputs" ? (
            <BookingInputInspector
              field={
                sections.bookingInputs.fields.find(
                  (item) => item.id === selectedBookingInputId,
                ) || null
              }
              allFields={sections.bookingInputs.fields}
              offerings={sections.offerings}
              onChange={(field) =>
                changeSections((current) => ({
                  ...current,
                  bookingInputs: {
                    ...current.bookingInputs,
                    fields: current.bookingInputs.fields.map((item) =>
                      item.id === field.id ? field : item,
                    ),
                  },
                }))
              }
            />
          ) : activeSection === "customerPage" ? (
            <ContentBlockInspector
              block={
                sections.customerPage.blocks.find(
                  (item) => item.id === selectedContentId,
                ) || null
              }
              onChange={(block) =>
                changeSections((current) => ({
                  ...current,
                  customerPage: {
                    ...current.customerPage,
                    blocks: current.customerPage.blocks.map((item) =>
                      item.id === block.id ? block : item,
                    ),
                  },
                }))
              }
            />
          ) : activeSection === "customerPreview" ? (
            <RuntimeInspector
              blueprint={blueprint}
              runtime={customerRuntime}
              runtimeVersionId={customerRuntimeVersionId}
              saving={runtimeSaving}
              onChange={handleRuntime}
            />
          ) : activeSection === "providerPreview" ? (
            <ProviderPreviewInspector blueprint={blueprint} />
          ) : selected ? (
            <OfferingsInspector
              key={activeSection}
              value={sections.offerings}
              selected={selected}
              initialTab={activeSection === "pricing" ? "pricing" : "general"}
              onSelect={setSelected}
              onChange={(next, reconcile) =>
                changeSections(
                  (current) => ({ ...current, offerings: next }),
                  reconcile,
                )
              }
            />
          ) : (
            <StudioSectionInspector
              section={activeSection}
              blueprint={blueprint}
            />
          )}
        </aside>
      </StudioWorkspace>
      <Modal
        open={Boolean(publishedSuccess)}
        onClose={() => setPublishedSuccess(null)}
        title="Studio version published"
        subtitle={
          publishedSuccess
            ? `Immutable version v${publishedSuccess.version} is ready.`
            : ""
        }
        size="sm"
        footer={
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => setPublishedSuccess(null)}
          >
            Done
          </button>
        }
      >
        <div className="studio-publish-success">
          <p>
            <strong>Published successfully. Not activated.</strong>
          </p>
          <p>
            Choose Activate from Version History when this release should become
            the customer runtime. Existing bookings remain pinned to their
            original version.
          </p>
          <small>Version ID: {publishedSuccess?.id}</small>
        </div>
      </Modal>
    </div>
  );
}

function StudioNav({
  active,
  readiness,
  basicsValid,
  offeringsValid,
  bookingInputsValid,
  providerCoverageValid,
  workflowValid,
  trackingValid,
  onChange,
}: {
  active: ActiveSection;
  readiness: ServiceReleaseReadiness | null;
  basicsValid: boolean;
  offeringsValid: boolean;
  bookingInputsValid: boolean;
  providerCoverageValid: boolean;
  workflowValid: boolean;
  trackingValid: boolean;
  onChange: (value: ActiveSection) => void;
}) {
  const { can } = useAdmin()
  const completion: Partial<Record<ActiveSection, boolean>> = {
    basics: basicsValid,
    offerings: offeringsValid,
    bookingInputs: bookingInputsValid,
    providerCoverage: providerCoverageValid,
    workflow: workflowValid,
    tracking: trackingValid,
  };
  const setup: Array<[ActiveSection, string]> = [
    ["basics", "Basics"],
    ["customerPage", "Customer Page"],
    ["offerings", "Offerings & Categories"],
    ["bookingInputs", "Booking Inputs"],
    ["pricing", "Pricing"],
    ["providerCoverage", "Provider & Coverage"],
    ["workflow", "Workflow & Actions"],
    ["tracking", "Tracking"],
    ["jobBrief", "Provider Job Brief"],
    ["notifications", "Notifications"],
  ];
  const releaseStatus = readiness ? (readiness.ready ? "ready" : "error") : "";
  const item = ([key, label]: [ActiveSection, string]) => (
    <button
      key={key}
      className={`studio-nav-item ${active === key ? "is-active" : ""}`}
      type="button"
      onClick={() => onChange(key)}
    >
      {label}
      {completion[key] ? <CheckCircle2 size={13} /> : null}
    </button>
  );
  return (
    <aside id="studio-navigation" className="studio-nav" aria-label="Service Studio navigation">
      <div className="studio-nav-group">
        <span>Service Setup</span>
        {setup.map(item)}
      </div>
      <div className="studio-nav-group">
        <span>Experience</span>
        {(
          [
            ["customerPreview", "Customer Preview"],
            ["providerPreview", "Provider Preview"],
          ] as Array<[ActiveSection, string]>
        ).map(item)}
      </div>
      <div className="studio-nav-group">
        <span>Release</span>
        <button
          className={`studio-nav-item ${active === "validation" ? "is-active" : ""}`}
          type="button"
          onClick={() => onChange("validation")}
        >
          Validation
          <span
            className={`studio-nav-status is-${releaseStatus || "unchecked"}`}
          >
            {readiness
              ? readiness.counts.errors || <CheckCircle2 size={13} />
              : "—"}
          </span>
        </button>
        <button
          className={`studio-nav-item ${active === "publish" ? "is-active" : ""}`}
          type="button"
          hidden={!can('services.publish')} onClick={() => onChange("publish")}
        >
          Publish
          {readiness?.ready ? (
            <CheckCircle2 size={13} />
          ) : (
            <LockKeyhole size={13} />
          )}
        </button>
      </div>
    </aside>
  );
}

function ReleaseInspector({
  blueprint,
  readiness,
  runtime,
}: {
  blueprint: ServiceBlueprint;
  readiness: ServiceReleaseReadiness | null;
  runtime: "LEGACY" | "STUDIO_V1";
}) {
  return (
    <>
      <div className="studio-inspector-heading">
        <span>Inspector</span>
        <h2>Release status</h2>
      </div>
      <div
        className={`studio-inspector-card ${readiness?.ready ? "is-valid" : ""}`}
      >
        <span>
          {readiness?.ready ? "Ready to publish" : "Validation required"}
        </span>
        <p>
          Publish creates an immutable version. Activation remains a separate,
          explicit operation.
        </p>
      </div>
      <dl className="studio-inspector-list">
        <div>
          <dt>Draft</dt>
          <dd>v{blueprint.versionNumber}</dd>
        </div>
        <div>
          <dt>Revision</dt>
          <dd>{blueprint.revision}</dd>
        </div>
        <div>
          <dt>Latest published</dt>
          <dd>
            {blueprint.publishedVersionNumber
              ? `v${blueprint.publishedVersionNumber}`
              : "None"}
          </dd>
        </div>
        <div>
          <dt>Current live</dt>
          <dd>{runtime === "STUDIO_V1" ? "Studio" : "Legacy"}</dd>
        </div>
      </dl>
      <div className="studio-inspector-note">
        <LockKeyhole size={16} />
        <p>
          Publishing and activation are audit logged. Existing bookings keep
          their pinned configuration.
        </p>
      </div>
    </>
  );
}

function BasicsEditor({
  value,
  categories,
  onChange,
}: {
  value: ServiceBlueprintBasics;
  categories: ServiceCategory[];
  onChange: (value: ServiceBlueprintBasics) => void;
}) {
  const { serviceId } = useParams();
  const { can } = useAdmin();
  const [uploading, setUploading] = useState<
    "icon" | "banner" | "detail" | null
  >(null);
  function patch(update: Partial<ServiceBlueprintBasics>) {
    onChange({ ...value, ...update });
  }
  async function media(kind: "icon" | "banner" | "detail", file: File) {
    setUploading(kind);
    try {
      const result = await uploadImage(file, "service-studio");
      const key =
        kind === "icon"
          ? "iconUrl"
          : kind === "banner"
            ? "bannerUrl"
            : "detailImageUrl";
      patch({ [key]: result.data.url });
    } catch (caught) {
      showToast(
        caught instanceof Error ? caught.message : "Upload failed",
        "error",
      );
    } finally {
      setUploading(null);
    }
  }
  return (
    <>
      <div className="studio-editor-heading">
        <div>
          <span>Service Setup</span>
          <h2>Basics</h2>
        </div>
        <p>
          Define service identity and catalog intent. Draft changes do not alter
          live bookings or fulfillment.
        </p>
      </div>
      <section className="studio-section">
        <div className="studio-section-heading">
          <h3>Service Identity</h3>
          <p>Names and organization used inside Service Studio.</p>
        </div>
        <div className="studio-form-grid two-col">
          <label className="field">
            <span>Service Name *</span>
            <input
              value={value.name}
              maxLength={140}
              onChange={(e) => patch({ name: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Short Name</span>
            <input
              value={value.shortName}
              maxLength={70}
              onChange={(e) => patch({ shortName: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Category</span>
            <select
              value={value.categoryId || ""}
              onChange={(e) => patch({ categoryId: e.target.value || null })}
            >
              <option value="">No category</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Subcategory</span>
            <input
              value={value.subcategory}
              onChange={(e) => patch({ subcategory: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Internal Service Code</span>
            <input
              value={value.internalCode}
              onChange={(e) => patch({ internalCode: e.target.value })}
            />
            <small>Metadata only; does not replace runtime identifiers.</small>
          </label>
          <label className="field">
            <span>Slug</span>
            <input
              value={value.slug}
              onChange={(e) => patch({ slug: e.target.value.toLowerCase() })}
            />
          </label>
        </div>
      </section>
      <section className="studio-section">
        <div className="studio-section-heading">
          <h3>Service Appearance</h3>
          <p>Cloud-hosted media; base64 is never stored in the blueprint.</p>
        </div>
        <div className="studio-media-grid">
          <MediaField
            kind="icon"
            url={value.iconUrl}
            uploading={uploading}
            onUpload={media}
            onExisting={(url) => patch({ iconUrl: url })}
            onRemove={() => patch({ iconUrl: "" })}
          />
          <div className="studio-media-stack">
            <MediaField
              kind="banner"
              url={value.bannerUrl}
              uploading={uploading}
              onUpload={media}
              onExisting={(url) => patch({ bannerUrl: url })}
              onRemove={() => patch({ bannerUrl: "" })}
            />
            <MediaField
              kind="detail"
              url={value.detailImageUrl}
              uploading={uploading}
              onUpload={media}
              onExisting={(url) => patch({ detailImageUrl: url })}
              onRemove={() => patch({ detailImageUrl: "" })}
            />
          </div>
        </div>
        {serviceId && can('services') && can('services.edit') && (
          <StudioCardPhoto key={serviceId} serviceId={serviceId} />
        )}
      </section>
      <section className="studio-section">
        <div className="studio-section-heading">
          <h3>Customer Description</h3>
          <p>Existing HTML remains compatible.</p>
        </div>
        <label className="field">
          <span>Short Description</span>
          <textarea
            rows={3}
            maxLength={320}
            value={value.shortDescription}
            onChange={(e) => patch({ shortDescription: e.target.value })}
          />
          <small>{value.shortDescription.length}/320 characters</small>
        </label>
        <RichTextEditor
          label="Full Description"
          value={value.descriptionHtml}
          onChange={(descriptionHtml) => patch({ descriptionHtml })}
          placeholder="Describe the service"
        />
      </section>
      <section className="studio-section">
        <div className="studio-section-heading">
          <h3>Booking Structure</h3>
          <p>
            This selects the Studio editor shape only; production customer
            booking stays unchanged.
          </p>
        </div>
        <div className="studio-choice-grid two">
          {(
            [
              [
                "DIRECT",
                "Direct Booking",
                "One service can be booked directly.",
              ],
              [
                "OFFERINGS",
                "Offerings / Sub-services",
                "Customers configure one or more Sub-services.",
              ],
            ] as const
          ).map(([mode, label, helper]) => (
            <label
              className={value.bookingMode === mode ? "is-selected" : ""}
              key={mode}
            >
              <input
                type="radio"
                checked={value.bookingMode === mode}
                onChange={() => patch({ bookingMode: mode })}
              />
              <span>
                <strong>{label}</strong>
                <small>{helper}</small>
              </span>
            </label>
          ))}
        </div>
      </section>
      <section className="studio-section">
        <div className="studio-section-heading">
          <h3>Fulfillment Template</h3>
          <p>
            Blueprint intent only; current production strategy is not rewritten.
          </p>
        </div>
        <div className="studio-choice-grid fulfillment">
          {FULFILLMENT_OPTIONS.map((option) => (
            <label
              className={
                value.fulfillmentTemplate === option.value ? "is-selected" : ""
              }
              key={option.value}
            >
              <input
                type="radio"
                checked={value.fulfillmentTemplate === option.value}
                onChange={() => patch({ fulfillmentTemplate: option.value })}
              />
              <span>
                <strong>{option.label}</strong>
                <small>{option.description}</small>
              </span>
            </label>
          ))}
        </div>
      </section>
      <section className="studio-section">
        <div className="studio-section-heading">
          <h3>Customer Visibility</h3>
          <p>
            Future publishing metadata; the customer app does not read this
            draft.
          </p>
        </div>
        <div className="studio-form-grid two-col">
          <label className="field">
            <span>Customer Category</span>
            <select
              value={value.visibility.customerCategoryId || ""}
              onChange={(e) =>
                patch({
                  visibility: {
                    ...value.visibility,
                    customerCategoryId: e.target.value || null,
                  },
                })
              }
            >
              <option value="">No customer category</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Customer Subcategory</span>
            <input
              value={value.visibility.customerSubcategory}
              onChange={(e) =>
                patch({
                  visibility: {
                    ...value.visibility,
                    customerSubcategory: e.target.value,
                  },
                })
              }
            />
          </label>
        </div>
        <div className="studio-toggle-list">
          {(
            [
              ["publishedToCustomerApp", "Published to Customer App"],
              ["showInSearch", "Show in Search"],
              ["showInAllServices", "Show in All Services"],
              ["featured", "Featured"],
            ] as const
          ).map(([key, label]) => (
            <label className="studio-toggle-row" key={key}>
              <span>
                <strong>{label}</strong>
                <small>Future catalog intent only.</small>
              </span>
              <input
                type="checkbox"
                checked={value.visibility[key]}
                onChange={(e) =>
                  patch({
                    visibility: {
                      ...value.visibility,
                      [key]: e.target.checked,
                    },
                  })
                }
              />
            </label>
          ))}
        </div>
      </section>
    </>
  );
}

function MediaField({
  kind,
  url,
  uploading,
  onUpload,
  onExisting,
  onRemove,
}: {
  kind: "icon" | "banner" | "detail";
  url: string;
  uploading: "icon" | "banner" | "detail" | null;
  onUpload: (kind: "icon" | "banner" | "detail", file: File) => void;
  onExisting: (url: string) => void;
  onRemove: () => void;
}) {
  const label =
    kind === "icon"
      ? "Service icon"
      : kind === "banner"
        ? "Cover media"
        : "Detail hero image";
  const guide =
    kind === "icon"
      ? "Square image recommended."
      : kind === "banner"
        ? "Recommended 5:3 aspect ratio."
        : "Recommended 4:3 aspect ratio. Shown at the top of the customer detail screen.";
  const previewClass =
    kind === "icon"
      ? "studio-icon-preview"
      : kind === "banner"
        ? "studio-cover-preview"
        : "studio-detail-preview";
  return (
    <div className={`studio-media-field is-${kind}`}>
      <span>{label}</span>
      <div className={previewClass}>
        {url ? (
          <img src={url} alt="" />
        ) : (
          <div>
            <ImageIcon size={25} />
            <span>No {label.toLowerCase()} uploaded</span>
          </div>
        )}
      </div>
      <div className="studio-media-actions">
        <AdminImageUploadControl
          label={uploading === kind ? "Uploading…" : url ? "Replace" : "Upload"}
          busy={uploading !== null}
          onFiles={(files) => {
            const file = Array.from(files)[0];
            if (file) onUpload(kind, file);
          }}
          onExisting={(assets) => {
            const asset = assets[0];
            if (asset) onExisting(asset.url);
          }}
        />
        {url ? (
          <button
            className="btn btn-ghost btn-sm"
            type="button"
            onClick={onRemove}
          >
            Remove
          </button>
        ) : null}
      </div>
      <small>{guide}</small>
    </div>
  );
}

function BasicsInspector({
  blueprint,
  validation,
}: {
  blueprint: ServiceBlueprint;
  validation: {
    valid: boolean;
    errors: string[];
    warnings: ServiceStudioValidationIssue[];
  } | null;
}) {
  return (
    <>
      <div className="studio-inspector-heading">
        <span>Inspector</span>
        <h2>Basics settings</h2>
      </div>
      <div className="studio-inspector-card">
        <span>Draft isolation</span>
        <p>
          Edits are stored in draft v{blueprint.versionNumber}. Existing
          services and bookings keep their published version.
        </p>
      </div>
      <dl className="studio-inspector-list">
        <div>
          <dt>Schema</dt>
          <dd>v{blueprint.schemaVersion}</dd>
        </div>
        <div>
          <dt>Revision</dt>
          <dd>{blueprint.revision}</dd>
        </div>
        <div>
          <dt>Published</dt>
          <dd>
            {blueprint.publishedVersionNumber
              ? `v${blueprint.publishedVersionNumber}`
              : "Not yet"}
          </dd>
        </div>
      </dl>
      {validation ? (
        <div
          className={`studio-validation ${validation.valid ? "is-valid" : "is-invalid"}`}
        >
          {validation.valid ? (
            <>
              <CheckCircle2 size={18} />
              <div>
                <strong>Draft valid</strong>
                <p>Ready for an immutable Studio version.</p>
              </div>
            </>
          ) : (
            <div>
              <strong>Needs attention</strong>
              <ul>
                {validation.errors.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : null}
      <div className="studio-inspector-note">
        <LockKeyhole size={16} />
        <p>
          Job Brief and Notifications publish as immutable, Booking-pinned
          presentation policy.
        </p>
      </div>
    </>
  );
}

function ProviderPreviewInspector({
  blueprint,
}: {
  blueprint: ServiceBlueprint;
}) {
  return (
    <>
      <div className="studio-inspector-heading">
        <span>Inspector</span>
        <h2>Provider Preview</h2>
      </div>
      <div className="studio-inspector-card">
        <span>Draft Preview</span>
        <p>
          Only simulated names, answers, media and schedule data are used here.
        </p>
      </div>
      <dl className="studio-inspector-list">
        <div>
          <dt>Draft</dt>
          <dd>v{blueprint.versionNumber}</dd>
        </div>
        <div>
          <dt>Published</dt>
          <dd>
            {blueprint.publishedVersionNumber
              ? `v${blueprint.publishedVersionNumber}`
              : "Not yet"}
          </dd>
        </div>
      </dl>
      <div className="studio-inspector-note">
        <LockKeyhole size={16} />
        <p>Production Customer data is never fetched for Studio preview.</p>
      </div>
    </>
  );
}

function RuntimeInspector({
  blueprint,
  runtime,
  runtimeVersionId,
  saving,
  onChange,
}: {
  blueprint: ServiceBlueprint;
  runtime: "LEGACY" | "STUDIO_V1";
  runtimeVersionId: string | null;
  saving: boolean;
  onChange: (mode: "LEGACY" | "STUDIO_V1") => Promise<boolean>;
}) {
  const { can } = useAdmin()
  const [confirmMode, setConfirmMode] = useState<"LEGACY" | "STUDIO_V1" | null>(
    null,
  );
  const canActivate =
    Boolean(blueprint.basePublishedVersionId) && runtime !== "STUDIO_V1";
  return (
    <>
      <div className="studio-inspector-heading">
        <span>Inspector</span>
        <h2>Customer runtime</h2>
      </div>
      <div className="studio-inspector-card">
        <span>Draft Preview</span>
        <p>
          Publishing creates an immutable version only. Runtime activation
          always requires a separate confirmation.
        </p>
      </div>
      <dl className="studio-inspector-list">
        <div>
          <dt>Runtime</dt>
          <dd>{runtime === "STUDIO_V1" ? "Studio" : "Legacy"}</dd>
        </div>
        <div>
          <dt>Active version</dt>
          <dd>
            {runtimeVersionId
              ? runtimeVersionId === blueprint.basePublishedVersionId
                ? `v${blueprint.publishedVersionNumber}`
                : "Pinned published version"
              : "None"}
          </dd>
        </div>
      </dl>
      <div className="studio-inspector-note">
        <LockKeyhole size={16} />
        <p>
          Activation pins the published version. Existing bookings remain
          unchanged.
        </p>
      </div>
      <div className="inspector-danger-row">
        {runtime === "STUDIO_V1" ? (
          <button
            className="btn btn-ghost btn-sm"
            type="button"
            disabled={saving}
            hidden={!can('services.publish')} onClick={() => setConfirmMode("LEGACY")}
          >
            {saving ? "Updating…" : "Use Legacy Runtime"}
          </button>
        ) : (
          <button
            className="btn btn-primary btn-sm"
            type="button"
            disabled={!canActivate || saving}
            title={
              !blueprint.basePublishedVersionId
                ? "Publish a version first"
                : undefined
            }
            hidden={!can('services.publish')} onClick={() => setConfirmMode("STUDIO_V1")}
          >
            {saving ? "Activating…" : "Activate Published Studio"}
          </button>
        )}
      </div>
      <Modal
        open={Boolean(confirmMode)}
        onClose={() => setConfirmMode(null)}
        title={
          confirmMode === "LEGACY"
            ? "Switch to Legacy runtime?"
            : "Activate latest published Studio version?"
        }
        subtitle="This affects new customer loads only; existing version-pinned bookings remain unchanged."
        size="sm"
        footer={
          <>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => setConfirmMode(null)}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              type="button"
              disabled={saving}
              onClick={async () => {
                if (confirmMode && (await onChange(confirmMode)))
                  setConfirmMode(null);
              }}
            >
              {saving ? "Updating…" : "Confirm runtime change"}
            </button>
          </>
        }
      >
        {" "}
        <p className="muted">
          The change is reversible and recorded in the Admin audit trail.
        </p>
      </Modal>
    </>
  );
}

function StudioSectionInspector({
  section,
  blueprint,
}: {
  section: ActiveSection;
  blueprint: ServiceBlueprint;
}) {
  return (
    <>
      <div className="studio-inspector-heading">
        <span>Inspector</span>
        <h2>
          {section === "pricing" ? "Pricing settings" : "Offering settings"}
        </h2>
      </div>
      <div className="studio-inspector-card">
        <span>Select an item</span>
        <p>
          {section === "pricing"
            ? "Choose a Sub-service to edit its price and Option effects."
            : "Choose a Category or nested item to edit focused settings."}
        </p>
      </div>
      <dl className="studio-inspector-list">
        <div>
          <dt>Draft</dt>
          <dd>v{blueprint.versionNumber}</dd>
        </div>
        <div>
          <dt>Revision</dt>
          <dd>{blueprint.revision}</dd>
        </div>
      </dl>
    </>
  );
}
