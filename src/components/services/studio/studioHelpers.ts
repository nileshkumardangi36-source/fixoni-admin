import type {
  ServiceOfferingCategory,
  ServiceOfferingsSection,
  ServiceOption,
  ServiceOptionGroup,
  ServiceSubService,
} from '../../../types'

export type StudioEntitySelection =
  | { type: 'category'; id: string }
  | { type: 'subService'; id: string }
  | { type: 'group'; id: string }
  | { type: 'option'; id: string }
  | null

export function studioId() {
  return crypto.randomUUID()
}

export function keyFrom(value: string, fallback: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || fallback
}

export function makeCategory(index: number): ServiceOfferingCategory {
  return {
    id: studioId(), title: `Category ${index}`, shortDescription: '', internalKey: `category-${index}`,
    media: { kind: 'NONE', url: '', aspectRatio: '4:3' },
    display: { showHeading: true, showDescription: true }, subServices: [],
  }
}

export function makeSubService(index: number): ServiceSubService {
  return {
    id: studioId(), title: `Sub-service ${index}`, shortDescription: '', internalKey: `sub-service-${index}`,
    media: { layout: 'NONE', url: '' }, pricing: { mode: 'NONE', amountMinor: 0 },
    selection: { allowDeselect: true }, optionGroups: [],
    details: { title: `Sub-service ${index}`, shortDescription: '', heroMediaUrl: '', showViewDetails: true, contentBlocks: [] },
  }
}

export function makeGroup(index: number): ServiceOptionGroup {
  return {
    id: studioId(), title: `Option Group ${index}`, shortDescription: '', internalKey: `option-group-${index}`,
    selection: { type: 'SINGLE', required: false, minSelections: 0, maxSelections: 1 },
    displayStyle: 'LIST', visibility: { mode: 'ALWAYS', match: 'ALL', conditions: [] }, options: [],
  }
}

export function makeOption(index: number): ServiceOption {
  return {
    id: studioId(), title: `Option ${index}`, shortDescription: '', internalKey: `option-${index}`,
    imageAspectRatio: '1:1', detailedDescription: '', contentBlocks: [],
    thumbnailUrl: '', badge: '', contentStyle: 'IMAGE_TEXT', priceEffect: { type: 'INCLUDED', amountMinor: 0 },
  }
}

function cloneOption(option: ServiceOption) {
  return { ...option, id: studioId(), title: `${option.title} copy`, internalKey: `${option.internalKey}-copy` }
}

export function duplicateOption(option: ServiceOption) {
  return cloneOption(option)
}

export function duplicateGroup(group: ServiceOptionGroup) {
  const optionIds = new Map<string, string>()
  const options = group.options.map((option) => {
    const next = cloneOption(option)
    optionIds.set(option.id, next.id)
    return next
  })
  return {
    ...group,
    id: studioId(),
    title: `${group.title} copy`,
    internalKey: `${group.internalKey}-copy`,
    options,
    visibility: {
      ...group.visibility,
      conditions: group.visibility.conditions.map((condition) => ({
        ...condition,
        id: studioId(),
        optionId: optionIds.get(condition.optionId) || condition.optionId,
      })),
    },
  }
}

export function duplicateSubService(sub: ServiceSubService) {
  const groupIds = new Map<string, string>()
  const optionIds = new Map<string, string>()
  const groups = sub.optionGroups.map((group) => {
    const nextGroupId = studioId()
    groupIds.set(group.id, nextGroupId)
    const options = group.options.map((option) => {
      const next = cloneOption(option)
      optionIds.set(option.id, next.id)
      return next
    })
    return { ...group, id: nextGroupId, options }
  }).map((group) => ({
    ...group,
    visibility: {
      ...group.visibility,
      conditions: group.visibility.conditions.map((condition) => ({
        ...condition,
        id: studioId(),
        groupId: groupIds.get(condition.groupId) || condition.groupId,
        optionId: optionIds.get(condition.optionId) || condition.optionId,
      })),
    },
  }))
  return { ...sub, id: studioId(), title: `${sub.title} copy`, internalKey: `${sub.internalKey}-copy`, optionGroups: groups }
}

export function duplicateCategory(category: ServiceOfferingCategory) {
  return {
    ...category,
    id: studioId(),
    title: `${category.title} copy`,
    internalKey: `${category.internalKey}-copy`,
    subServices: category.subServices.map(duplicateSubService),
  }
}

export function findCategory(section: ServiceOfferingsSection, id: string) {
  return section.categories.find((item) => item.id === id)
}

export function findSubService(section: ServiceOfferingsSection, id: string) {
  for (const category of section.categories) {
    const subService = category.subServices.find((item) => item.id === id)
    if (subService) return { category, subService }
  }
  return undefined
}

export function findGroup(section: ServiceOfferingsSection, id: string) {
  for (const category of section.categories) for (const subService of category.subServices) {
    const group = subService.optionGroups.find((item) => item.id === id)
    if (group) return { category, subService, group }
  }
  return undefined
}

export function findOption(section: ServiceOfferingsSection, id: string) {
  for (const category of section.categories) for (const subService of category.subServices) {
    for (const group of subService.optionGroups) {
      const option = group.options.find((item) => item.id === id)
      if (option) return { category, subService, group, option }
    }
  }
  return undefined
}

export function updateCategory(section: ServiceOfferingsSection, id: string, update: (value: ServiceOfferingCategory) => ServiceOfferingCategory) {
  return { ...section, categories: section.categories.map((item) => item.id === id ? update(item) : item) }
}

export function updateSubService(section: ServiceOfferingsSection, id: string, update: (value: ServiceSubService) => ServiceSubService) {
  return { ...section, categories: section.categories.map((category) => ({ ...category, subServices: category.subServices.map((item) => item.id === id ? update(item) : item) })) }
}

export function updateGroup(section: ServiceOfferingsSection, id: string, update: (value: ServiceOptionGroup) => ServiceOptionGroup) {
  return updateSubServicesDeep(section, (sub) => ({ ...sub, optionGroups: sub.optionGroups.map((item) => item.id === id ? update(item) : item) }))
}

export function updateOption(section: ServiceOfferingsSection, id: string, update: (value: ServiceOption) => ServiceOption) {
  return updateSubServicesDeep(section, (sub) => ({ ...sub, optionGroups: sub.optionGroups.map((group) => ({ ...group, options: group.options.map((item) => item.id === id ? update(item) : item) })) }))
}

function updateSubServicesDeep(section: ServiceOfferingsSection, update: (value: ServiceSubService) => ServiceSubService) {
  return { ...section, categories: section.categories.map((category) => ({ ...category, subServices: category.subServices.map(update) })) }
}

export function dependencyUses(section: ServiceOfferingsSection, id: string) {
  const uses: string[] = []
  for (const category of section.categories) for (const sub of category.subServices) for (const group of sub.optionGroups) {
    if (group.visibility.conditions.some((condition) => condition.groupId === id || condition.optionId === id)) uses.push(group.title)
  }
  return uses
}

export function moveItem<T extends { id: string }>(items: T[], draggedId: string, targetId: string) {
  const from = items.findIndex((item) => item.id === draggedId)
  const to = items.findIndex((item) => item.id === targetId)
  if (from < 0 || to < 0 || from === to) return items
  const next = [...items]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

export function money(minor: number) {
  return `₹${(minor / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}
