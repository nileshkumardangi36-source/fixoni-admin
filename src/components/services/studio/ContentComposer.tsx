import {
  ArrowLeft,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Image as ImageIcon,
  LockKeyhole,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  uploadImage,
  uploadVideo,
  type AdminMediaAsset,
} from "../../../api/uploads";
import type {
  ServiceContentBlock,
  ServiceContentMediaItem,
  ServiceCustomerPageSection,
  ServiceStudioSections,
} from "../../../types";
import { showToast } from "../../Toast";
import { Modal } from "../../ui/Modal";
import { RichTextEditor } from "../../ui/RichTextEditor";
import { SelectionPreview } from "./SelectionPreview";
import { studioId } from "./studioHelpers";
import { StudioSettingsModal } from "./StudioSettingsModal";
import { AdminImageUploadControl } from "../../products/AdminImageUploadControl";

const CONTENT_LABELS: Record<ServiceContentBlock["type"], string> = {
  CORE_SERVICE_DETAILS: "Core Service Details",
  OFFERINGS: "Offerings",
  RICH_TEXT: "Rich Description",
  TEXT: "Text / Heading",
  IMAGE: "Image",
  VIDEO: "Video",
  BULLET_LIST: "Bullet List",
  CHECKLIST: "Checklist",
  HIGHLIGHT: "Highlight Card",
  HORIZONTAL_SLIDER: "Horizontal Slider",
  MIXED_SLIDER: "Mixed Media Slider",
  VERTICAL_STICKY_STACK: "Vertical Sticky Stack",
  DIVIDER: "Divider / Spacer",
};

const ADDABLE = (
  Object.keys(CONTENT_LABELS) as ServiceContentBlock["type"][]
).filter((type) => !["CORE_SERVICE_DETAILS", "OFFERINGS"].includes(type));

function mediaItem(index = 1): ServiceContentMediaItem {
  return {
    id: studioId(),
    mediaType: "IMAGE",
    url: "",
    posterUrl: "",
    alt: "",
    eyebrow: "",
    title: `Card ${index}`,
    description: "",
  };
}

function makeContentBlock(
  type: ServiceContentBlock["type"],
): ServiceContentBlock {
  const base = { id: studioId(), schemaVersion: 1, type };
  if (type === "RICH_TEXT") return { ...base, html: "" };
  if (type === "TEXT")
    return { ...base, title: "", body: "", level: "SECTION_HEADING" };
  if (type === "IMAGE")
    return { ...base, url: "", aspectRatio: "4:3", alt: "", caption: "" };
  if (type === "VIDEO")
    return {
      ...base,
      url: "",
      posterUrl: "",
      muted: true,
      autoplay: false,
      caption: "",
    };
  if (type === "BULLET_LIST" || type === "CHECKLIST")
    return { ...base, title: "", items: [{ id: studioId(), text: "" }] };
  if (type === "HIGHLIGHT")
    return {
      ...base,
      eyebrow: "",
      title: "",
      description: "",
      mediaUrl: "",
      mediaAlt: "",
    };
  if (type === "HORIZONTAL_SLIDER" || type === "MIXED_SLIDER")
    return {
      ...base,
      title: "",
      settings: {
        autoplay: false,
        allowSwipe: true,
        loop: false,
        indicators: true,
        intervalMs: 5000,
      },
      items: [mediaItem()],
    };
  if (type === "VERTICAL_STICKY_STACK")
    return {
      ...base,
      title: "",
      cards: [mediaItem(1), mediaItem(2)],
      stickyOffset: "BELOW_APP_BAR",
    };
  return { ...base, spacing: "STANDARD" };
}

type ListProps = {
  blocks: ServiceContentBlock[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onChange: (blocks: ServiceContentBlock[], reconcile?: boolean) => void;
  title?: string;
};

export function ContentBlockList({
  blocks,
  selectedId,
  onSelect,
  onChange,
  title = "Page Structure",
}: ListProps) {
  const [picker, setPicker] = useState(false);
  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= blocks.length || blocks[target].type === "CORE_SERVICE_DETAILS" || blocks[target].locked) return;
    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next, true);
  }
  function add(type: ServiceContentBlock["type"]) {
    const block = makeContentBlock(type);
    onChange([...blocks, block]);
    onSelect(block.id);
    setPicker(false);
  }
  return (
    <div className="content-structure">
      <div className="content-panel-heading">
        <span>Content</span>
        <h3>{title}</h3>
      </div>
      <div className="content-block-list">
        {blocks.map((block, index) => (
          <button
            type="button"
            className={`content-block-row ${selectedId === block.id ? "is-selected" : ""}`}
            key={block.id}
            onClick={() => onSelect(block.id)}
          >
            <GripVertical size={15} aria-hidden="true" />
            <span>
              <strong>{CONTENT_LABELS[block.type]}</strong>
              <small>
                {block.type === "VERTICAL_STICKY_STACK"
                  ? `${block.cards?.length || 0} cards · page scroll driven`
                  : block.locked
                    ? "Controlled core region"
                    : block.title?.trim() || "Customer content"}
              </small>
            </span>
            <span className="content-row-actions">
              {block.locked || block.type === "OFFERINGS" ? (
                <LockKeyhole size={14} />
              ) : (
                <>
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label="Move block up"
                    onClick={(e) => {
                      e.stopPropagation();
                      move(index, -1);
                    }}
                  >
                    <ArrowUp size={13} />
                  </span>
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label="Move block down"
                    onClick={(e) => {
                      e.stopPropagation();
                      move(index, 1);
                    }}
                  >
                    <ArrowDown size={13} />
                  </span>
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label="Delete block"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChange(blocks.filter((item) => item.id !== block.id));
                    }}
                  >
                    <Trash2 size={13} />
                  </span>
                </>
              )}
            </span>
          </button>
        ))}
      </div>
      <button
        className="btn btn-ghost content-add"
        type="button"
        onClick={() => setPicker(true)}
      >
        <Plus size={15} /> Add Content Block
      </button>
      <Modal
        open={picker}
        onClose={() => setPicker(false)}
        title="Add Content"
        subtitle="Choose a controlled customer-facing block."
        size="sm"
      >
        <div className="content-picker">
          {ADDABLE.map((type) => (
            <button type="button" key={type} onClick={() => add(type)}>
              <span>{CONTENT_LABELS[type]}</span>
              <small>
                {type === "VERTICAL_STICKY_STACK"
                  ? "Locks cards to page scroll; video cards autoplay only while visible."
                  : "Uses Fixoni customer typography and spacing."}
              </small>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}

export function CustomerPageComposer({
  serviceId,
  sections,
  selectedId,
  onSelect,
  onChange,
}: {
  serviceId: string;
  sections: ServiceStudioSections;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onChange: (value: ServiceCustomerPageSection, reconcile?: boolean) => void;
}) {
  return (
    <>
      <div className="studio-editor-heading content-heading">
        <div>
          <span>Customer Experience</span>
          <h2>Customer Page</h2>
        </div>
        <p>
          Compose the draft customer page with controlled blocks. The core hero
          remains compatible with current service fields.
        </p>
      </div>
      <div className="content-composer">
        <ContentBlockList
          blocks={sections.customerPage.blocks}
          selectedId={selectedId}
          onSelect={onSelect}
          onChange={(blocks, reconcile) =>
            onChange({ ...sections.customerPage, blocks }, reconcile)
          }
        />
        <MobileExperiencePreview
          serviceId={serviceId}
          sections={sections}
          onChange={onChange}
        />
      </div>
    </>
  );
}

export function CustomerExperiencePreview({
  serviceId,
  sections,
  onChange,
}: {
  serviceId: string;
  sections: ServiceStudioSections;
  onChange?: (value: ServiceCustomerPageSection) => void;
}) {
  return (
    <>
      <div className="studio-editor-heading content-heading">
        <div>
          <span>Experience</span>
          <h2>Customer Preview</h2>
        </div>
        <p>
          Draft Preview uses the mutable Studio definition and never changes
          customer runtime.
        </p>
      </div>
      <MobileExperiencePreview
        serviceId={serviceId}
        sections={sections}
        standalone
        onChange={onChange}
      />
    </>
  );
}

function MobileExperiencePreview({
  serviceId,
  sections,
  standalone = false,
  onChange,
}: {
  serviceId: string;
  sections: ServiceStudioSections;
  standalone?: boolean;
  onChange?: (value: ServiceCustomerPageSection) => void;
}) {
  const continuesIntoBooking =
    sections.bookingInputs.fields.length > 0 ||
    sections.basics.bookingMode === "OFFERINGS";
  return (
    <div
      className={`customer-mobile-frame ${standalone ? "is-standalone" : ""}`}
    >
      <div className="customer-mobile-label">
        <span>Draft Preview</span>
        <small>Service Detail</small>
      </div>
      <div className="customer-mobile-scroll">
        <div
          className={`customer-preview-hero ${sections.basics.detailImageUrl ? "has-detail-image" : ""}`}
        >
          {sections.basics.detailImageUrl || sections.basics.bannerUrl ? (
            <img
              src={sections.basics.detailImageUrl || sections.basics.bannerUrl}
              alt=""
            />
          ) : (
            <div className="customer-preview-hero-fallback">
              <ImageIcon />
            </div>
          )}
          <div>
            <h3>{sections.basics.name || "Untitled service"}</h3>
            {sections.basics.shortDescription?.trim() ? (
              <p>{sections.basics.shortDescription}</p>
            ) : null}
            {sections.basics.descriptionHtml?.trim() ? (
              <div
                className="customer-preview-core-description"
                dangerouslySetInnerHTML={{
                  __html: sections.basics.descriptionHtml,
                }}
              />
            ) : null}
          </div>
        </div>
        <div className="customer-preview-flow">
          {sections.customerPage.blocks.map((block) =>
            block.type === "CORE_SERVICE_DETAILS" ? null : block.type ===
              "OFFERINGS" ? (
              sections.basics.bookingMode === "OFFERINGS" ? (
                <SelectionPreview
                  key={block.id}
                  serviceId={serviceId}
                  sections={sections}
                />
              ) : null
            ) : (
              <PreviewBlock
                key={block.id}
                block={block}
                onChange={
                  onChange
                    ? (next) =>
                        onChange({
                          ...sections.customerPage,
                          blocks: sections.customerPage.blocks.map((row) =>
                            row.id === next.id ? next : row,
                          ),
                        })
                    : undefined
                }
              />
            ),
          )}
        </div>
        <div className="customer-preview-cta">
          {continuesIntoBooking ? "Continue" : "Book now"}
        </div>
      </div>
    </div>
  );
}

export function PreviewBlock({
  block,
  onChange,
}: {
  block: ServiceContentBlock;
  onChange?: (block: ServiceContentBlock) => void;
}) {
  const textItems = (
    (block.items || []) as Array<{ id: string; text?: string }>
  ).filter((item) => item.text?.trim());
  const mediaItems = ((block.items || []) as ServiceContentMediaItem[]).filter(
    mediaItemHasContent,
  );
  if (block.type === "RICH_TEXT")
    return block.html?.trim() ? (
      <div
        className="customer-content-block rich-preview"
        dangerouslySetInnerHTML={{ __html: block.html }}
      />
    ) : null;
  if (block.type === "TEXT")
    return block.title?.trim() || block.body?.trim() ? (
      <div
        className={`customer-content-block is-${(block.level || "BODY").toLowerCase()}`}
      >
        {block.title?.trim() ? <h3>{block.title}</h3> : null}
        {block.body?.trim() ? <p>{block.body}</p> : null}
      </div>
    ) : null;
  if (block.type === "IMAGE")
    return block.url ? (
      <figure className="customer-content-block">
        <img
          className="customer-preview-media"
          src={block.url}
          alt={block.alt || ""}
        />
        {block.caption?.trim() ? (
          <figcaption>{block.caption}</figcaption>
        ) : null}
      </figure>
    ) : null;
  if (block.type === "VIDEO")
    return block.url ? (
      <figure className="customer-content-block customer-preview-video">
        <ViewportAutoplayVideo
          src={block.playbackUrl || block.url}
          poster={block.posterUrl}
        />
        {block.caption?.trim() ? (
          <figcaption>{block.caption}</figcaption>
        ) : null}
      </figure>
    ) : null;
  if (block.type === "BULLET_LIST" || block.type === "CHECKLIST")
    return block.title?.trim() || textItems.length ? (
      <div className="customer-content-block">
        {block.title?.trim() ? <h3>{block.title}</h3> : null}
        {textItems.length ? (
          <ul className={block.type === "CHECKLIST" ? "is-checklist" : ""}>
            {textItems.map((item) => (
              <li key={item.id}>
                {block.type === "CHECKLIST" ? <Check size={15} /> : null}
                {item.text}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    ) : null;
  if (block.type === "HIGHLIGHT") {
    const hasMetadata = Boolean(
      block.eyebrow?.trim() || block.title?.trim() || block.description?.trim(),
    );
    return block.mediaUrl || hasMetadata ? (
      <article className="customer-content-block customer-highlight">
        {block.mediaUrl ? (
          <img src={block.mediaUrl} alt={block.mediaAlt || ""} />
        ) : null}
        {hasMetadata ? (
          <div className="customer-highlight-meta">
            {block.eyebrow?.trim() ? <small>{block.eyebrow}</small> : null}
            {block.title?.trim() ? <h3>{block.title}</h3> : null}
            {block.description?.trim() ? <p>{block.description}</p> : null}
          </div>
        ) : null}
      </article>
    ) : null;
  }
  if (block.type === "HORIZONTAL_SLIDER" || block.type === "MIXED_SLIDER")
    return (
      <section className="customer-content-block">
        {block.title?.trim() ? <h3>{block.title}</h3> : null}
        <div className="customer-preview-slider">
          {(onChange
            ? ((block.items || []) as ServiceContentMediaItem[])
            : mediaItems
          ).map((item, index, items) => (
            <div className="studio-preview-slide" key={item.id}>
              {onChange ? (
                <div className="studio-slide-order">
                  <span>
                    Card {index + 1} / {items.length}
                  </span>
                  <button
                    type="button"
                    aria-label={`Move card ${index + 1} left`}
                    disabled={index === 0}
                    onClick={() => {
                      const reordered = [...items];
                      [reordered[index - 1], reordered[index]] = [
                        reordered[index],
                        reordered[index - 1],
                      ];
                      onChange({ ...block, items: reordered });
                    }}
                  >
                    <ArrowLeft size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move card ${index + 1} right`}
                    disabled={index === items.length - 1}
                    onClick={() => {
                      const reordered = [...items];
                      [reordered[index + 1], reordered[index]] = [
                        reordered[index],
                        reordered[index + 1],
                      ];
                      onChange({ ...block, items: reordered });
                    }}
                  >
                    <ArrowRight size={15} />
                  </button>
                </div>
              ) : null}
              <PreviewMediaCard item={item} />
            </div>
          ))}
        </div>
      </section>
    );
  if (block.type === "VERTICAL_STICKY_STACK") {
    const cards = (block.cards || []).filter(mediaItemHasContent);
    return block.title?.trim() || cards.length ? (
      <section className="customer-content-block customer-preview-stack">
        {block.title?.trim() ? <h3>{block.title}</h3> : null}
        {cards.map((item, index) => (
          <div
            className="customer-preview-stack-card"
            style={{ top: `${12 + index * 8}px` }}
            key={item.id}
          >
            <PreviewMediaCard item={item} />
          </div>
        ))}
      </section>
    ) : null;
  }
  return (
    <div
      className={`customer-preview-divider is-${(block.spacing || "STANDARD").toLowerCase()}`}
    />
  );
}

function mediaItemHasContent(item: ServiceContentMediaItem) {
  return Boolean(
    item.url?.trim() ||
      item.playbackUrl?.trim() ||
      item.eyebrow?.trim() ||
      item.title?.trim() ||
      item.description?.trim(),
  );
}

function PreviewMediaCard({ item }: { item: ServiceContentMediaItem }) {
  const hasMetadata = Boolean(
    item.eyebrow?.trim() || item.title?.trim() || item.description?.trim(),
  );
  return (
    <article
      className={`customer-preview-media-card ${hasMetadata ? "" : "has-no-metadata"}`}
    >
      {item.url ? (
        item.mediaType === "VIDEO" ? (
          <ViewportAutoplayVideo
            src={item.playbackUrl || item.url}
            poster={item.posterUrl}
          />
        ) : (
          <img src={item.url} alt={item.alt || ""} />
        )
      ) : (
        <div className="customer-preview-media-empty">
          <ImageIcon />
        </div>
      )}
      {hasMetadata ? (
        <div className="customer-preview-media-meta">
          {item.eyebrow ? <small>{item.eyebrow}</small> : null}
          {item.title ? <strong>{item.title}</strong> : null}
          {item.description ? <p>{item.description}</p> : null}
        </div>
      ) : null}
    </article>
  );
}

function ViewportAutoplayVideo({
  src,
  poster,
}: {
  src: string;
  poster?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let visible = false;
    const sync = () => {
      if (visible && document.visibilityState === "visible") {
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(
          entry?.isIntersecting && entry.intersectionRatio >= 0.55,
        );
        sync();
      },
      { threshold: [0, 0.25, 0.55, 0.8] },
    );
    observer.observe(video);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      video.pause();
    };
  }, [src]);
  return (
    <video
      ref={ref}
      src={src}
      poster={poster || undefined}
      muted
      loop
      playsInline
      preload="metadata"
      aria-label="Service video"
    />
  );
}

export function ContentBlockInspector({
  block,
  onChange,
}: {
  block: ServiceContentBlock | null;
  onChange: (block: ServiceContentBlock) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [, setMediaTarget] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const title = block ? CONTENT_LABELS[block.type] : "Content settings";
  const listItems = useMemo(
    () =>
      block && ["BULLET_LIST", "CHECKLIST"].includes(block.type)
        ? ((block.items || []) as Array<{ id: string; text: string }>)
        : [],
    [block],
  );
  if (!block)
    return (
      <>
        <div className="studio-inspector-heading">
          <span>Inspector</span>
          <h2>Content settings</h2>
        </div>
        <div className="studio-inspector-card">
          <span>Select a block</span>
          <p>Choose a Page Structure item to edit focused settings.</p>
        </div>
      </>
    );
  const patch = (value: Partial<ServiceContentBlock>) =>
    onChange({ ...block, ...value });
  async function upload(
    file: File,
    video: boolean,
    apply: (url: string) => void,
    target = "media",
  ) {
    setUploading(true);
    setMediaTarget(target);
    try {
      const result = video
        ? await uploadVideo(file, "service-studio/content")
        : await uploadImage(file, "service-studio/content");
      apply(result.data.url);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Upload failed",
        "error",
      );
    } finally {
      setUploading(false);
      setMediaTarget(null);
    }
  }
  const complex = [
    "VIDEO",
    "HORIZONTAL_SLIDER",
    "MIXED_SLIDER",
    "VERTICAL_STICKY_STACK",
  ].includes(block.type);
  return (
    <>
      <div className="studio-inspector-heading">
        <span>Inspector</span>
        <h2>{title}</h2>
      </div>
      {complex ? (
        <ComplexSettingsLauncher
          block={block}
          open={settingsOpen}
          onOpen={() => setSettingsOpen(true)}
          onClose={() => setSettingsOpen(false)}
          onSave={onChange}
        />
      ) : null}
      {block.type === "CORE_SERVICE_DETAILS" ? (
        <div className="studio-inspector-card">
          <span>Controlled core region</span>
          <p>
            Image/video, title and current rich description come from Basics and
            legacy-compatible service fields.
          </p>
        </div>
      ) : null}
      {block.type === "OFFERINGS" ? (
        <div className="inspector-form">
          {(
            [
              "showCategoryMedia",
              "showCategoryDescription",
              "showSubServiceDescription",
              "showViewDetails",
            ] as const
          ).map((key) => (
            <label className="studio-check" key={key}>
              <input
                type="checkbox"
                checked={block.presentation?.[key] !== false}
                onChange={(e) =>
                  patch({
                    presentation: {
                      showCategoryMedia: true,
                      showCategoryDescription: true,
                      showSubServiceDescription: true,
                      showViewDetails: true,
                      ...block.presentation,
                      [key]: e.target.checked,
                    },
                  })
                }
              />{" "}
              {key
                .replace(/([A-Z])/g, " $1")
                .replace(/^./, (v) => v.toUpperCase())}
            </label>
          ))}
        </div>
      ) : null}
      {block.type === "RICH_TEXT" ? (
        <RichTextEditor
          label="Content"
          value={block.html || ""}
          onChange={(html) => patch({ html })}
        />
      ) : null}
      {block.type === "TEXT" ? (
        <div className="inspector-form">
          <Field
            label="Title"
            value={block.title || ""}
            onChange={(title) => patch({ title })}
          />
          <Area
            label="Body"
            value={block.body || ""}
            onChange={(body) => patch({ body })}
          />
          <label className="field">
            <span>Visual level</span>
            <select
              value={block.level}
              onChange={(e) =>
                patch({ level: e.target.value as ServiceContentBlock["level"] })
              }
            >
              <option value="SECTION_HEADING">Section heading</option>
              <option value="SUBHEADING">Subheading</option>
              <option value="BODY">Body</option>
            </select>
          </label>
        </div>
      ) : null}
      {block.type === "IMAGE" ? (
        <div className="inspector-form">
          <MediaControl
            label="Image"
            busy={uploading}
            onFile={(file) => void upload(file, false, (url) => patch({ url }))}
            onExisting={(asset) => patch({ url: asset.url })}
          />
          <label className="field">
            <span>Aspect ratio</span>
            <select
              value={block.aspectRatio}
              onChange={(e) =>
                patch({
                  aspectRatio: e.target
                    .value as ServiceContentBlock["aspectRatio"],
                })
              }
            >
              <option>4:3</option>
              <option>16:9</option>
              <option value="ADAPTIVE">Original / adaptive</option>
            </select>
          </label>
          <Field
            label="Accessibility description"
            value={block.alt || ""}
            onChange={(alt) => patch({ alt })}
          />
          <Field
            label="Caption"
            value={block.caption || ""}
            onChange={(caption) => patch({ caption })}
          />
        </div>
      ) : null}
      {["BULLET_LIST", "CHECKLIST"].includes(block.type) ? (
        <div className="inspector-form">
          <Field
            label="Title"
            value={block.title || ""}
            onChange={(title) => patch({ title })}
          />
          {listItems.map((item, index) => (
            <div className="content-item-editor" key={item.id}>
              <GripVertical size={14} />
              <input
                value={item.text}
                onChange={(e) =>
                  patch({
                    items: listItems.map((row) =>
                      row.id === item.id
                        ? { ...row, text: e.target.value }
                        : row,
                    ),
                  })
                }
              />
              <button
                type="button"
                onClick={() =>
                  patch({
                    items: listItems.filter((row) => row.id !== item.id),
                  })
                }
              >
                <Trash2 size={14} />
              </button>
              <span>{index + 1}</span>
            </div>
          ))}
          <button
            className="btn btn-ghost btn-sm"
            type="button"
            onClick={() =>
              patch({ items: [...listItems, { id: studioId(), text: "" }] })
            }
          >
            <Plus size={14} /> Add Item
          </button>
        </div>
      ) : null}
      {block.type === "HIGHLIGHT" ? (
        <div className="inspector-form">
          <Field
            label="Eyebrow / tag"
            value={block.eyebrow || ""}
            onChange={(eyebrow) => patch({ eyebrow })}
          />
          <Field
            label="Title"
            value={block.title || ""}
            onChange={(title) => patch({ title })}
          />
          <Area
            label="Description"
            value={block.description || ""}
            onChange={(description) => patch({ description })}
          />
          <MediaControl
            label="Optional media"
            busy={uploading}
            onFile={(file) =>
              void upload(file, false, (mediaUrl) => patch({ mediaUrl }))
            }
            onExisting={(asset) => patch({ mediaUrl: asset.url })}
          />
          <small className="studio-media-guidance">
            Recommended image: 4:3 aspect ratio.
          </small>
        </div>
      ) : null}
      {block.type === "DIVIDER" ? (
        <label className="field">
          <span>Spacing</span>
          <select
            value={block.spacing}
            onChange={(e) =>
              patch({
                spacing: e.target.value as ServiceContentBlock["spacing"],
              })
            }
          >
            <option value="COMPACT">Compact</option>
            <option value="STANDARD">Standard</option>
            <option value="SPACIOUS">Spacious</option>
          </select>
        </label>
      ) : null}
    </>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
function Area({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
function MediaControl({
  label,
  accept = "image/*",
  busy,
  onFile,
  onExisting,
}: {
  label: string;
  accept?: string;
  busy: boolean;
  onFile: (file: File) => void;
  onExisting?: (asset: AdminMediaAsset) => void;
}) {
  const video = accept.startsWith("video");
  return (
    <AdminImageUploadControl
      label={label}
      busy={busy}
      accept={video ? "video" : "image"}
      onFiles={(files) => {
        const file = Array.from(files)[0];
        if (file) onFile(file);
      }}
      onExisting={
        onExisting
          ? (assets) => {
              const asset = assets[0];
              if (asset) onExisting(asset);
            }
          : undefined
      }
    />
  );
}

type UploadedAsset = Awaited<ReturnType<typeof uploadVideo>>["data"];
type UploadFn = (
  file: File,
  video: boolean,
  apply: (asset: UploadedAsset) => void,
  target?: string,
) => Promise<void>;

function ComplexSettingsLauncher({
  block,
  open,
  onOpen,
  onClose,
  onSave,
}: {
  block: ServiceContentBlock;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSave: (block: ServiceContentBlock) => void;
}) {
  const count =
    block.type === "VERTICAL_STICKY_STACK"
      ? block.cards?.length || 0
      : ((block.items || []) as ServiceContentMediaItem[]).length;
  return (
    <>
      <div className="studio-inspector-card studio-complex-summary">
        <span>
          {block.type === "VIDEO"
            ? block.url
              ? "Video configured"
              : "No video uploaded"
            : `${count} card${count === 1 ? "" : "s"} configured`}
        </span>
        <p>
          Use the full editor for media, metadata, order and playback settings.
        </p>
        <button
          className="btn btn-primary btn-sm"
          type="button"
          onClick={onOpen}
        >
          <Settings2 size={14} /> Configure
        </button>
      </div>
      <StudioSettingsModal
        open={open}
        title={`Configure ${CONTENT_LABELS[block.type]}`}
        subtitle="Changes are staged until Save settings."
        value={block}
        onClose={onClose}
        onSave={onSave}
      >
        {(draft, setDraft) => (
          <ComplexContentEditor block={draft} onChange={setDraft} />
        )}
      </StudioSettingsModal>
    </>
  );
}

function ComplexContentEditor({
  block,
  onChange,
}: {
  block: ServiceContentBlock;
  onChange: (block: ServiceContentBlock) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<string | null>(null);
  const upload: UploadFn = async (file, video, apply, target = "media") => {
    setUploading(true);
    setMediaTarget(target);
    try {
      const result = video
        ? await uploadVideo(file, "service-studio/content")
        : await uploadImage(file, "service-studio/content");
      apply(result.data);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Upload failed",
        "error",
      );
    } finally {
      setUploading(false);
      setMediaTarget(null);
    }
  };
  if (block.type === "VIDEO")
    return (
      <div className="studio-settings-grid">
        <div className="studio-settings-preview">
          {block.url ? (
            <video
              src={block.playbackUrl || block.url}
              poster={block.posterUrl || undefined}
              controls
              playsInline
              preload="metadata"
            />
          ) : (
            <div className="customer-preview-media-empty">
              <ImageIcon />
            </div>
          )}
        </div>
        <div className="inspector-form">
          <MediaControl
            accept="video/*"
            label={block.url ? "Replace video" : "Upload video"}
            busy={uploading}
            onFile={(file) =>
              void upload(file, true, (asset) =>
                onChange({ ...block, ...asset, resourceType: "video" }),
              )
            }
            onExisting={(asset) =>
              onChange({
                ...block,
                url: asset.url,
                playbackUrl: asset.playbackUrl || asset.url,
                publicId: asset.publicId,
                format: asset.format || "",
                duration: asset.duration || null,
                bytes: asset.bytes || null,
                resourceType: "video",
              })
            }
          />
          <MediaControl
            label={block.posterUrl ? "Replace poster" : "Upload poster"}
            busy={uploading}
            onFile={(file) =>
              void upload(file, false, (asset) =>
                onChange({ ...block, posterUrl: asset.url }),
              )
            }
            onExisting={(asset) => onChange({ ...block, posterUrl: asset.url })}
          />
          {block.url ? (
            <button
              className="btn btn-ghost btn-sm"
              type="button"
              onClick={() =>
                onChange({
                  ...block,
                  url: "",
                  playbackUrl: "",
                  publicId: "",
                  format: "",
                  duration: null,
                  bytes: null,
                })
              }
            >
              Remove video
            </button>
          ) : null}
          <div className="studio-inspector-card">
            <span>Customer playback</span>
            <p>
              Autoplays muted and loops only while the video is visible. Player
              controls stay hidden.
            </p>
          </div>
          <Field
            label="Caption"
            value={block.caption || ""}
            onChange={(caption) => onChange({ ...block, caption })}
          />
          {block.format ? (
            <small>
              {block.format.toUpperCase()} ·{" "}
              {Math.round((block.duration || 0) * 10) / 10}s
            </small>
          ) : null}
        </div>
      </div>
    );
  if (block.type === "VERTICAL_STICKY_STACK")
    return (
      <StackInspector
        block={block}
        busy={uploading}
        mediaTarget={mediaTarget}
        upload={upload}
        onChange={onChange}
      />
    );
  return (
    <SliderInspector
      block={block}
      busy={uploading}
      mediaTarget={mediaTarget}
      upload={upload}
      onChange={onChange}
    />
  );
}

function SliderInspector({
  block,
  busy,
  mediaTarget,
  upload,
  onChange,
}: {
  block: ServiceContentBlock;
  busy: boolean;
  mediaTarget: string | null;
  upload: UploadFn;
  onChange: (block: ServiceContentBlock) => void;
}) {
  const items = (block.items || []) as ServiceContentMediaItem[];
  const patchItems = (next: ServiceContentMediaItem[]) =>
    onChange({ ...block, items: next });
  return (
    <div className="inspector-form studio-repeated-editor">
      <Field
        label="Section title"
        value={block.title || ""}
        onChange={(title) => onChange({ ...block, title })}
      />
      <label className="studio-check">
        <input
          type="checkbox"
          checked={block.settings?.autoplay === true}
          onChange={(e) =>
            onChange({
              ...block,
              settings: {
                allowSwipe: true,
                loop: false,
                indicators: true,
                intervalMs: 5000,
                ...block.settings,
                autoplay: e.target.checked,
              },
            })
          }
        />{" "}
        Autoplay horizontal slider
      </label>
      <label className="field">
        <span>Autoplay interval</span>
        <select
          value={block.settings?.intervalMs || 5000}
          onChange={(e) =>
            onChange({
              ...block,
              settings: {
                autoplay: false,
                allowSwipe: true,
                loop: false,
                indicators: true,
                ...block.settings,
                intervalMs: Number(e.target.value),
              },
            })
          }
        >
          <option value={3000}>3 seconds</option>
          <option value={5000}>5 seconds</option>
          <option value={8000}>8 seconds</option>
        </select>
      </label>
      {items.map((item, index) => (
        <MediaItemEditor
          key={item.id}
          item={item}
          mixed={block.type === "MIXED_SLIDER"}
          busy={busy && mediaTarget === item.id}
          onChange={(next) =>
            patchItems(items.map((row) => (row.id === item.id ? next : row)))
          }
          onDelete={() => patchItems(items.filter((row) => row.id !== item.id))}
          onUpload={(file, video) =>
            void upload(
              file,
              video,
              (asset) =>
                patchItems(
                  items.map((row) =>
                    row.id === item.id
                      ? {
                          ...row,
                          ...asset,
                          resourceType: video ? "video" : "image",
                        }
                      : row,
                  ),
                ),
              item.id,
            )
          }
          onPoster={(file) =>
            void upload(
              file,
              false,
              (asset) =>
                patchItems(
                  items.map((row) =>
                    row.id === item.id ? { ...row, posterUrl: asset.url } : row,
                  ),
                ),
              `${item.id}-poster`,
            )
          }
          index={index}
        />
      ))}
      <button
        className="btn btn-ghost btn-sm"
        type="button"
        onClick={() => patchItems([...items, mediaItem(items.length + 1)])}
      >
        <Plus size={14} /> Add slide
      </button>
    </div>
  );
}
function StackInspector({
  block,
  busy,
  mediaTarget,
  upload,
  onChange,
}: {
  block: ServiceContentBlock;
  busy: boolean;
  mediaTarget: string | null;
  upload: UploadFn;
  onChange: (block: ServiceContentBlock) => void;
}) {
  const cards = block.cards || [];
  const patchCards = (next: ServiceContentMediaItem[]) =>
    onChange({ ...block, cards: next });
  return (
    <div className="inspector-form studio-repeated-editor">
      <div className="studio-inspector-card">
        <span>Vertical movement</span>
        <p>
          Driven by customer page scroll. Video cards autoplay muted and loop
          only while visible.
        </p>
      </div>
      <Field
        label="Section title"
        value={block.title || ""}
        onChange={(title) => onChange({ ...block, title })}
      />
      {cards.map((item, index) => (
        <MediaItemEditor
          key={item.id}
          item={item}
          mixed
          busy={busy && mediaTarget === item.id}
          onChange={(next) =>
            patchCards(cards.map((row) => (row.id === item.id ? next : row)))
          }
          onDelete={() => patchCards(cards.filter((row) => row.id !== item.id))}
          onUpload={(file, video) =>
            void upload(
              file,
              video,
              (asset) =>
                patchCards(
                  cards.map((row) =>
                    row.id === item.id
                      ? {
                          ...row,
                          ...asset,
                          resourceType: video ? "video" : "image",
                        }
                      : row,
                  ),
                ),
              item.id,
            )
          }
          onPoster={(file) =>
            void upload(
              file,
              false,
              (asset) =>
                patchCards(
                  cards.map((row) =>
                    row.id === item.id ? { ...row, posterUrl: asset.url } : row,
                  ),
                ),
              `${item.id}-poster`,
            )
          }
          index={index}
        />
      ))}
      <button
        className="btn btn-ghost btn-sm"
        type="button"
        onClick={() => patchCards([...cards, mediaItem(cards.length + 1)])}
      >
        <Plus size={14} /> Add Card
      </button>
    </div>
  );
}
function MediaItemEditor({
  item,
  mixed,
  busy,
  index,
  onChange,
  onDelete,
  onUpload,
  onPoster,
}: {
  item: ServiceContentMediaItem;
  mixed: boolean;
  busy: boolean;
  index: number;
  onChange: (item: ServiceContentMediaItem) => void;
  onDelete: () => void;
  onUpload: (file: File, video: boolean) => void;
  onPoster: (file: File) => void;
}) {
  return (
    <div className="content-card-editor">
      <div className="studio-card-editor-heading">
        <strong>Card {index + 1}</strong>
        <button type="button" onClick={onDelete} aria-label="Delete card">
          <Trash2 size={14} />
        </button>
      </div>
      <div className="studio-card-editor-media">
        {mixed ? (
          <label className="field">
            <span>Media type</span>
            <select
              value={item.mediaType}
              onChange={(e) =>
                onChange({
                  ...item,
                  mediaType: e.target.value as "IMAGE" | "VIDEO",
                  url: "",
                  playbackUrl: "",
                  posterUrl: "",
                  publicId: "",
                  format: "",
                  resourceType: e.target.value === "VIDEO" ? "video" : "image",
                })
              }
            >
              <option value="IMAGE">Image</option>
              <option value="VIDEO">Video</option>
            </select>
          </label>
        ) : null}
        {item.url ? (
          item.mediaType === "VIDEO" ? (
            <video
              className="studio-media-preview"
              src={item.playbackUrl || item.url}
              poster={item.posterUrl || undefined}
              controls
              playsInline
              preload="metadata"
            />
          ) : (
            <img className="studio-media-preview" src={item.url} alt="" />
          )
        ) : null}
        <MediaControl
          label={
            busy ? "Uploading…" : item.url ? "Replace media" : "Upload media"
          }
          accept={item.mediaType === "VIDEO" ? "video/*" : "image/*"}
          busy={busy}
          onFile={(file) => onUpload(file, item.mediaType === "VIDEO")}
          onExisting={(asset) =>
            onChange({
              ...item,
              url: asset.url,
              playbackUrl:
                asset.resourceType === "video"
                  ? asset.playbackUrl || asset.url
                  : "",
              publicId: asset.publicId,
              format: asset.format || "",
              duration: asset.duration || null,
              bytes: asset.bytes || null,
              resourceType: asset.resourceType,
            })
          }
        />
        {item.mediaType === "VIDEO" ? (
          <MediaControl
            label={item.posterUrl ? "Replace poster" : "Upload poster"}
            busy={busy}
            onFile={onPoster}
            onExisting={(asset) => onChange({ ...item, posterUrl: asset.url })}
          />
        ) : null}
        {item.url ? (
          <button
            className="btn btn-ghost btn-sm"
            type="button"
            onClick={() =>
              onChange({
                ...item,
                url: "",
                playbackUrl: "",
                posterUrl: "",
                publicId: "",
                format: "",
              })
            }
          >
            Remove media
          </button>
        ) : null}
      </div>
      <div className="studio-card-editor-fields">
        <Field
          label="Eyebrow"
          value={item.eyebrow}
          onChange={(eyebrow) => onChange({ ...item, eyebrow })}
        />
        <Field
          label="Title"
          value={item.title}
          onChange={(title) => onChange({ ...item, title })}
        />
        <Area
          label="Description"
          value={item.description}
          onChange={(description) => onChange({ ...item, description })}
        />
      </div>
    </div>
  );
}
