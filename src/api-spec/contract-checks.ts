// Contract checks between the hand-written zod schemas (the runtime
// validation layer inside the feature services) and the generated OpenAPI
// types (src/api/generated/api.d.ts, produced from
// src/api-spec/engine-openapi.json by `npm run api:generate`).
//
// Each check below is a concrete pair: the zod schema's inferred output and
// the generated OpenAPI type it mirrors must remain mutually assignable.
// Each check is written out explicitly (no shared generic wrapper) so every
// assertion evaluates against concrete types and fails on its own line,
// naming the operation through the property key. Update the zod schema (or
// the generated snapshot) — never this file — when a check fails.
//
// Mutually-assignability catches required fields added/removed/retyped by the
// engine, nullability and enum changes, and nested entity drift. It cannot
// catch the engine gaining *optional* request-body fields (optional-target
// assignability tolerates them) — check the snapshot diff in review for
// those. Multipart bodies (user image, organization logo) are excluded: the
// generated document renders binary fields as `string`, while the schemas
// intentionally use `z.file()`.

import type { z } from "zod";

import type {
  ApiJsonResponse,
  ApiPathParams,
  ApiRequestBody,
} from "@/api-spec/api-operations";
import type {
  createWorkspaceBodySchema,
  workspaceMemberResponseSchema,
  workspaceMembersResponseSchema,
  workspaceResponseSchema,
  workspaceWithMembershipResponseSchema,
  workspacesResponseSchema,
} from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import type {
  addWorkspaceMemberBodySchema,
  updateWorkspaceBodySchema,
  updateWorkspaceMemberRoleBodySchema,
} from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import type { getPermissionsResponseSchema } from "@/app/[lang]/(panel)/workspaces/services/permission-service";
import type {
  changePasswordBodySchema,
  changePasswordResponseSchema,
  listSessionsResponseSchema,
  revokeSessionBodySchema,
  revokeSessionResponseSchema,
  userResponseSchema,
} from "@/app/[lang]/(panel)/user/services/user-service";
import type {
  createOrganizationAccountBodySchema,
  createOrganizationAccountResponseSchema,
  createOrganizationUserBodySchema,
  createOrganizationUserResponseSchema,
  organizationMemberResponseSchema,
  organizationMembersResponseSchema,
  organizationWithMembershipResponseSchema,
  organizationsResponseSchema,
  updateOrganizationBodySchema,
  updateOrganizationMemberRoleBodySchema,
  updateOrganizationResponseSchema,
} from "@/app/[lang]/(panel)/organizations/services/organization-service";
import type {
  acceptInviteParamsSchema,
  acceptInviteResponseSchema,
  invitationResponseSchema,
  organizationInvitationsResponseSchema,
  sendInviteBodySchema,
} from "@/app/[lang]/(panel)/user/services/invitation-service";
import type {
  signInWithEmailResponseSchema,
  signOutResponseSchema,
} from "@/app/[lang]/(auth)/services/sign-in-service";
import type { createAccountResponseSchema } from "@/app/[lang]/(auth)/services/sign-up-service";
import type {
  categoriesResponseSchema,
  categoryResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/menu/services/catalog-category-service";
import type {
  createCategoryBodySchema,
  reorderCategoriesBodySchema,
  updateCategoryBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/menu/schemas/catalog-category-schema";
import type {
  attachModifierGroupBodySchema,
  availabilityWindowResponseSchema,
  availabilityWindowsResponseSchema,
  createAvailabilityWindowBodySchema,
  createItemVariantBodySchema,
  createMenuItemBodySchema,
  itemImageResponseSchema,
  itemModifierAttachmentResponseSchema,
  itemModifierGroupsResponseSchema,
  itemResponseSchema,
  itemsResponseSchema,
  setSoldOutBodySchema,
  updateItemVariantBodySchema,
  updateMenuItemBodySchema,
  variantResponseSchema,
  variantsResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/menu/schemas/catalog-item-schema";
import type {
  stationsResponseSchema,
  taxClassesResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/menu/schemas/catalog-settings-schema";
import type {
  stationResponseSchema,
  stationsResponseSchema as stationServiceStationsResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/menu/services/catalog-station-service";
import type {
  createStationBodySchema,
  reorderStationsBodySchema,
  updateStationBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/menu/schemas/catalog-station-schema";
import type {
  modifierGroupChildrenResponseSchema,
  modifierGroupResponseSchema,
  modifierGroupsResponseSchema,
  modifierNestingResponseSchema,
  modifierResponseSchema,
  modifiersResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/menu/services/catalog-modifier-service";
import type {
  attachChildGroupBodySchema,
  createModifierBodySchema,
  createModifierGroupBodySchema,
  updateModifierBodySchema,
  updateModifierGroupBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/menu/schemas/catalog-modifier-schema";
import type {
  sectionResponseSchema,
  sectionsResponseSchema,
  tableResponseSchema,
  tablesResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/services/floor-service";
import type {
  createSectionBodySchema,
  reorderSectionsBodySchema,
  updateSectionBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-section-schema";
import type {
  createTableBodySchema,
  updateTableBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";
import type {
  mergeTablesBodySchema,
  seatTableBodySchema,
  transitionTableStateBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/dining-view/schemas/table-ops-schema";
import type {
  reservationsResponseSchema,
  reservationResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/reservations/services/reservation-service";
import type {
  createReservationBodySchema,
  seatReservationBodySchema,
  updateReservationBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/reservations/schemas/reservation-schema";
import type {
  ingredientResponseSchema,
  ingredientsResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/services/inventory-ingredient-service";
import type {
  createIngredientBodySchema,
  updateIngredientBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/schemas/inventory-ingredient-schema";
import type {
  ingredientStockResponseSchema,
  stockResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/services/inventory-stock-service";
import type {
  supplierResponseSchema,
  suppliersResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/services/inventory-supplier-service";
import type {
  createSupplierBodySchema,
  updateSupplierBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/schemas/inventory-supplier-schema";
import type {
  conversionResponseSchema,
  conversionsResponseSchema,
  systemConversionsResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/services/inventory-conversion-service";
import type {
  createConversionBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/schemas/inventory-conversion-schema";
import type {
  movementResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/services/inventory-movement-service";
import type {
  recordAdjustmentBodySchema,
  recordWasteBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/schemas/inventory-movement-schema";
import type {
  parLevelsResponseSchema,
  replaceParLevelsResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/services/inventory-par-level-service";
import type {
  replaceParLevelsBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/schemas/inventory-par-level-schema";
import type {
  createRecipeBodySchema,
  updateRecipeBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/schemas/inventory-recipe-schema";
import type {
  recipeResponseSchema,
  recipesResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/services/inventory-recipe-service";
import type {
  purchaseOrderResponseSchema,
  purchaseOrdersResponseSchema,
  transitionResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/services/inventory-purchase-order-service";
import type {
  createPurchaseOrderBodySchema,
  receivePurchaseOrderBodySchema,
  updatePurchaseOrderBodySchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/inventory/schemas/inventory-purchase-order-schema";
import type { activityResponseSchema } from "@/services/activity-service";

type Extends<A, B> = A extends B ? true : false;

type Assert<T extends true> = T;

type WorkspaceChecks = {
  getWorkspaces: [
    Assert<Extends<z.infer<typeof workspacesResponseSchema>, ApiJsonResponse<"getWorkspaces">>>,
    Assert<Extends<ApiJsonResponse<"getWorkspaces">, z.infer<typeof workspacesResponseSchema>>>,
  ];
  getWorkspaceById: [
    Assert<Extends<z.infer<typeof workspaceWithMembershipResponseSchema>, ApiJsonResponse<"getWorkspaceById">>>,
    Assert<Extends<ApiJsonResponse<"getWorkspaceById">, z.infer<typeof workspaceWithMembershipResponseSchema>>>,
  ];
  getWorkspaceMembers: [
    Assert<Extends<z.infer<typeof workspaceMembersResponseSchema>, ApiJsonResponse<"getWorkspaceMembers">>>,
    Assert<Extends<ApiJsonResponse<"getWorkspaceMembers">, z.infer<typeof workspaceMembersResponseSchema>>>,
  ];
  createWorkspaceResponse: [
    Assert<Extends<z.infer<typeof workspaceResponseSchema>, ApiJsonResponse<"createWorkspace", 201>>>,
    Assert<Extends<ApiJsonResponse<"createWorkspace", 201>, z.infer<typeof workspaceResponseSchema>>>,
  ];
  updateWorkspaceResponse: [
    Assert<Extends<z.infer<typeof workspaceResponseSchema>, ApiJsonResponse<"updateWorkspace">>>,
    Assert<Extends<ApiJsonResponse<"updateWorkspace">, z.infer<typeof workspaceResponseSchema>>>,
  ];
  workspaceMemberResponse: [
    Assert<Extends<z.infer<typeof workspaceMemberResponseSchema>, ApiJsonResponse<"updateWorkspaceMemberRole">>>,
    Assert<Extends<ApiJsonResponse<"updateWorkspaceMemberRole">, z.infer<typeof workspaceMemberResponseSchema>>>,
  ];
  createWorkspaceBody: [
    Assert<Extends<z.infer<typeof createWorkspaceBodySchema>, ApiRequestBody<"createWorkspace">>>,
    Assert<Extends<ApiRequestBody<"createWorkspace">, z.infer<typeof createWorkspaceBodySchema>>>,
  ];
  updateWorkspaceBody: [
    Assert<Extends<z.infer<typeof updateWorkspaceBodySchema>, ApiRequestBody<"updateWorkspace">>>,
    Assert<Extends<ApiRequestBody<"updateWorkspace">, z.infer<typeof updateWorkspaceBodySchema>>>,
  ];
  addWorkspaceMemberBody: [
    Assert<Extends<z.infer<typeof addWorkspaceMemberBodySchema>, ApiRequestBody<"addWorkspaceMember">>>,
    Assert<Extends<ApiRequestBody<"addWorkspaceMember">, z.infer<typeof addWorkspaceMemberBodySchema>>>,
  ];
  updateWorkspaceMemberRoleBody: [
    Assert<Extends<z.infer<typeof updateWorkspaceMemberRoleBodySchema>, ApiRequestBody<"updateWorkspaceMemberRole">>>,
    Assert<Extends<ApiRequestBody<"updateWorkspaceMemberRole">, z.infer<typeof updateWorkspaceMemberRoleBodySchema>>>,
  ];
};

type PermissionsChecks = {
  getPermissions: [
    Assert<Extends<z.infer<typeof getPermissionsResponseSchema>, ApiJsonResponse<"getPermissions">>>,
    Assert<Extends<ApiJsonResponse<"getPermissions">, z.infer<typeof getPermissionsResponseSchema>>>,
  ];
};

type UserChecks = {
  getUserInfo: [
    Assert<Extends<z.infer<typeof userResponseSchema>, ApiJsonResponse<"getUserInfo">>>,
    Assert<Extends<ApiJsonResponse<"getUserInfo">, z.infer<typeof userResponseSchema>>>,
  ];
  updateUserInfoResponse: [
    Assert<Extends<z.infer<typeof userResponseSchema>, ApiJsonResponse<"updateUserInfo">>>,
    Assert<Extends<ApiJsonResponse<"updateUserInfo">, z.infer<typeof userResponseSchema>>>,
  ];
  updateUserImageResponse: [
    Assert<Extends<z.infer<typeof userResponseSchema>, ApiJsonResponse<"updateUserImage">>>,
    Assert<Extends<ApiJsonResponse<"updateUserImage">, z.infer<typeof userResponseSchema>>>,
  ];
  changePasswordResponse: [
    Assert<Extends<z.infer<typeof changePasswordResponseSchema>, ApiJsonResponse<"changePassword">>>,
    Assert<Extends<ApiJsonResponse<"changePassword">, z.infer<typeof changePasswordResponseSchema>>>,
  ];
  changePasswordBody: [
    Assert<Extends<z.infer<typeof changePasswordBodySchema>, ApiRequestBody<"changePassword">>>,
    Assert<Extends<ApiRequestBody<"changePassword">, z.infer<typeof changePasswordBodySchema>>>,
  ];
  listSessions: [
    Assert<Extends<z.infer<typeof listSessionsResponseSchema>, ApiJsonResponse<"listSessions">>>,
    Assert<Extends<ApiJsonResponse<"listSessions">, z.infer<typeof listSessionsResponseSchema>>>,
  ];
  revokeSessionResponse: [
    Assert<Extends<z.infer<typeof revokeSessionResponseSchema>, ApiJsonResponse<"revokeSession">>>,
    Assert<Extends<ApiJsonResponse<"revokeSession">, z.infer<typeof revokeSessionResponseSchema>>>,
  ];
  revokeSessionBody: [
    Assert<Extends<z.infer<typeof revokeSessionBodySchema>, ApiRequestBody<"revokeSession">>>,
    Assert<Extends<ApiRequestBody<"revokeSession">, z.infer<typeof revokeSessionBodySchema>>>,
  ];
};

type OrganizationChecks = {
  getOrganizations: [
    Assert<Extends<z.infer<typeof organizationsResponseSchema>, ApiJsonResponse<"getOrganizations">>>,
    Assert<Extends<ApiJsonResponse<"getOrganizations">, z.infer<typeof organizationsResponseSchema>>>,
  ];
  getOrganizationById: [
    Assert<Extends<z.infer<typeof organizationWithMembershipResponseSchema>, ApiJsonResponse<"getOrganizationById">>>,
    Assert<Extends<ApiJsonResponse<"getOrganizationById">, z.infer<typeof organizationWithMembershipResponseSchema>>>,
  ];
  getOrganizationMembers: [
    Assert<Extends<z.infer<typeof organizationMembersResponseSchema>, ApiJsonResponse<"getOrganizationMembers">>>,
    Assert<Extends<ApiJsonResponse<"getOrganizationMembers">, z.infer<typeof organizationMembersResponseSchema>>>,
  ];
  updateOrganizationResponse: [
    Assert<Extends<z.infer<typeof updateOrganizationResponseSchema>, ApiJsonResponse<"updateOrganization">>>,
    Assert<Extends<ApiJsonResponse<"updateOrganization">, z.infer<typeof updateOrganizationResponseSchema>>>,
  ];
  updateOrganizationLogoResponse: [
    Assert<Extends<z.infer<typeof updateOrganizationResponseSchema>, ApiJsonResponse<"updateOrganizationLogo">>>,
    Assert<Extends<ApiJsonResponse<"updateOrganizationLogo">, z.infer<typeof updateOrganizationResponseSchema>>>,
  ];
  organizationMemberResponse: [
    Assert<Extends<z.infer<typeof organizationMemberResponseSchema>, ApiJsonResponse<"updateOrganizationMemberRole">>>,
    Assert<Extends<ApiJsonResponse<"updateOrganizationMemberRole">, z.infer<typeof organizationMemberResponseSchema>>>,
  ];
  createOrganizationAccountResponse: [
    Assert<Extends<z.infer<typeof createOrganizationAccountResponseSchema>, ApiJsonResponse<"createAccount", 201>>>,
    Assert<Extends<ApiJsonResponse<"createAccount", 201>, z.infer<typeof createOrganizationAccountResponseSchema>>>,
  ];
  createOrganizationUserResponse: [
    Assert<Extends<z.infer<typeof createOrganizationUserResponseSchema>, ApiJsonResponse<"createOrganizationUser", 201>>>,
    Assert<Extends<ApiJsonResponse<"createOrganizationUser", 201>, z.infer<typeof createOrganizationUserResponseSchema>>>,
  ];
  updateOrganizationBody: [
    Assert<Extends<z.infer<typeof updateOrganizationBodySchema>, ApiRequestBody<"updateOrganization">>>,
    Assert<Extends<ApiRequestBody<"updateOrganization">, z.infer<typeof updateOrganizationBodySchema>>>,
  ];
  updateOrganizationMemberRoleBody: [
    Assert<Extends<z.infer<typeof updateOrganizationMemberRoleBodySchema>, ApiRequestBody<"updateOrganizationMemberRole">>>,
    Assert<Extends<ApiRequestBody<"updateOrganizationMemberRole">, z.infer<typeof updateOrganizationMemberRoleBodySchema>>>,
  ];
  createOrganizationAccountBody: [
    Assert<Extends<z.infer<typeof createOrganizationAccountBodySchema>, ApiRequestBody<"createAccount">>>,
    Assert<Extends<ApiRequestBody<"createAccount">, z.infer<typeof createOrganizationAccountBodySchema>>>,
  ];
  createOrganizationUserBody: [
    Assert<Extends<z.infer<typeof createOrganizationUserBodySchema>, ApiRequestBody<"createOrganizationUser">>>,
    Assert<Extends<ApiRequestBody<"createOrganizationUser">, z.infer<typeof createOrganizationUserBodySchema>>>,
  ];
};

type InvitationChecks = {
  getMyInvitations: [
    Assert<Extends<z.infer<typeof organizationInvitationsResponseSchema>, ApiJsonResponse<"getMyInvitations">>>,
    Assert<Extends<ApiJsonResponse<"getMyInvitations">, z.infer<typeof organizationInvitationsResponseSchema>>>,
  ];
  getOrganizationInvitations: [
    Assert<Extends<z.infer<typeof organizationInvitationsResponseSchema>, ApiJsonResponse<"getOrganizationInvitations">>>,
    Assert<Extends<ApiJsonResponse<"getOrganizationInvitations">, z.infer<typeof organizationInvitationsResponseSchema>>>,
  ];
  acceptInviteResponse: [
    Assert<Extends<z.infer<typeof acceptInviteResponseSchema>, ApiJsonResponse<"acceptInvite">>>,
    Assert<Extends<ApiJsonResponse<"acceptInvite">, z.infer<typeof acceptInviteResponseSchema>>>,
  ];
  declineInviteResponse: [
    Assert<Extends<z.infer<typeof invitationResponseSchema>, ApiJsonResponse<"declineInvite">>>,
    Assert<Extends<ApiJsonResponse<"declineInvite">, z.infer<typeof invitationResponseSchema>>>,
  ];
  sendInviteResponse: [
    Assert<Extends<z.infer<typeof invitationResponseSchema>, ApiJsonResponse<"sendInvite", 201>>>,
    Assert<Extends<ApiJsonResponse<"sendInvite", 201>, z.infer<typeof invitationResponseSchema>>>,
  ];
  revokeInviteResponse: [
    Assert<Extends<z.infer<typeof invitationResponseSchema>, ApiJsonResponse<"revokeInvite">>>,
    Assert<Extends<ApiJsonResponse<"revokeInvite">, z.infer<typeof invitationResponseSchema>>>,
  ];
  sendInviteBody: [
    Assert<Extends<z.infer<typeof sendInviteBodySchema>, ApiRequestBody<"sendInvite">>>,
    Assert<Extends<ApiRequestBody<"sendInvite">, z.infer<typeof sendInviteBodySchema>>>,
  ];
  acceptInviteParams: [
    Assert<Extends<z.infer<typeof acceptInviteParamsSchema>, ApiPathParams<"acceptInvite">>>,
    Assert<Extends<ApiPathParams<"acceptInvite">, z.infer<typeof acceptInviteParamsSchema>>>,
  ];
};

type SignInChecks = {
  signInWithEmail: [
    Assert<Extends<z.infer<typeof signInWithEmailResponseSchema>, ApiJsonResponse<"signInWithEmail">>>,
    Assert<Extends<ApiJsonResponse<"signInWithEmail">, z.infer<typeof signInWithEmailResponseSchema>>>,
  ];
  signOut: [
    Assert<Extends<z.infer<typeof signOutResponseSchema>, ApiJsonResponse<"signOut">>>,
    Assert<Extends<ApiJsonResponse<"signOut">, z.infer<typeof signOutResponseSchema>>>,
  ];
};

type SignUpChecks = {
  createAccountResponse: [
    Assert<Extends<z.infer<typeof createAccountResponseSchema>, ApiJsonResponse<"createAccountWithOrganization", 201>>>,
    Assert<Extends<ApiJsonResponse<"createAccountWithOrganization", 201>, z.infer<typeof createAccountResponseSchema>>>,
  ];
};

type CatalogCategoryChecks = {
  getCategories: [
    Assert<Extends<z.infer<typeof categoriesResponseSchema>, ApiJsonResponse<"getCategories">>>,
    Assert<Extends<ApiJsonResponse<"getCategories">, z.infer<typeof categoriesResponseSchema>>>,
  ];
  createCategoryResponse: [
    Assert<Extends<z.infer<typeof categoryResponseSchema>, ApiJsonResponse<"createCategory", 201>>>,
    Assert<Extends<ApiJsonResponse<"createCategory", 201>, z.infer<typeof categoryResponseSchema>>>,
  ];
  updateCategoryResponse: [
    Assert<Extends<z.infer<typeof categoryResponseSchema>, ApiJsonResponse<"updateCategory">>>,
    Assert<Extends<ApiJsonResponse<"updateCategory">, z.infer<typeof categoryResponseSchema>>>,
  ];
  archiveCategoryResponse: [
    Assert<Extends<z.infer<typeof categoryResponseSchema>, ApiJsonResponse<"archiveCategory">>>,
    Assert<Extends<ApiJsonResponse<"archiveCategory">, z.infer<typeof categoryResponseSchema>>>,
  ];
  reorderCategoriesResponse: [
    Assert<Extends<z.infer<typeof categoriesResponseSchema>, ApiJsonResponse<"reorderCategories">>>,
    Assert<Extends<ApiJsonResponse<"reorderCategories">, z.infer<typeof categoriesResponseSchema>>>,
  ];
  createCategoryBody: [
    Assert<Extends<z.infer<typeof createCategoryBodySchema>, ApiRequestBody<"createCategory">>>,
    Assert<Extends<ApiRequestBody<"createCategory">, z.infer<typeof createCategoryBodySchema>>>,
  ];
  updateCategoryBody: [
    Assert<Extends<z.infer<typeof updateCategoryBodySchema>, ApiRequestBody<"updateCategory">>>,
    Assert<Extends<ApiRequestBody<"updateCategory">, z.infer<typeof updateCategoryBodySchema>>>,
  ];
  reorderCategoriesBody: [
    Assert<Extends<z.infer<typeof reorderCategoriesBodySchema>, ApiRequestBody<"reorderCategories">>>,
    Assert<Extends<ApiRequestBody<"reorderCategories">, z.infer<typeof reorderCategoriesBodySchema>>>,
  ];
};

type CatalogItemChecks = {
  getMenuItems: [
    Assert<Extends<z.infer<typeof itemsResponseSchema>, ApiJsonResponse<"getMenuItems">>>,
    Assert<Extends<ApiJsonResponse<"getMenuItems">, z.infer<typeof itemsResponseSchema>>>,
  ];
  getMenuItemById: [
    Assert<Extends<z.infer<typeof itemResponseSchema>, ApiJsonResponse<"getMenuItemById">>>,
    Assert<Extends<ApiJsonResponse<"getMenuItemById">, z.infer<typeof itemResponseSchema>>>,
  ];
  createMenuItemResponse: [
    Assert<Extends<z.infer<typeof itemResponseSchema>, ApiJsonResponse<"createMenuItem", 201>>>,
    Assert<Extends<ApiJsonResponse<"createMenuItem", 201>, z.infer<typeof itemResponseSchema>>>,
  ];
  updateMenuItemResponse: [
    Assert<Extends<z.infer<typeof itemResponseSchema>, ApiJsonResponse<"updateMenuItem">>>,
    Assert<Extends<ApiJsonResponse<"updateMenuItem">, z.infer<typeof itemResponseSchema>>>,
  ];
  archiveMenuItemResponse: [
    Assert<Extends<z.infer<typeof itemResponseSchema>, ApiJsonResponse<"archiveMenuItem">>>,
    Assert<Extends<ApiJsonResponse<"archiveMenuItem">, z.infer<typeof itemResponseSchema>>>,
  ];
  updateMenuItemImageResponse: [
    Assert<Extends<z.infer<typeof itemImageResponseSchema>, ApiJsonResponse<"updateMenuItemImage">>>,
    Assert<Extends<ApiJsonResponse<"updateMenuItemImage">, z.infer<typeof itemImageResponseSchema>>>,
  ];
  deleteMenuItemImageResponse: [
    Assert<Extends<z.infer<typeof itemImageResponseSchema>, ApiJsonResponse<"deleteMenuItemImage">>>,
    Assert<Extends<ApiJsonResponse<"deleteMenuItemImage">, z.infer<typeof itemImageResponseSchema>>>,
  ];
  createMenuItemBody: [
    Assert<Extends<z.infer<typeof createMenuItemBodySchema>, ApiRequestBody<"createMenuItem">>>,
    Assert<Extends<ApiRequestBody<"createMenuItem">, z.infer<typeof createMenuItemBodySchema>>>,
  ];
  updateMenuItemBody: [
    Assert<Extends<z.infer<typeof updateMenuItemBodySchema>, ApiRequestBody<"updateMenuItem">>>,
    Assert<Extends<ApiRequestBody<"updateMenuItem">, z.infer<typeof updateMenuItemBodySchema>>>,
  ];
  getItemVariants: [
    Assert<Extends<z.infer<typeof variantsResponseSchema>, ApiJsonResponse<"getItemVariants">>>,
    Assert<Extends<ApiJsonResponse<"getItemVariants">, z.infer<typeof variantsResponseSchema>>>,
  ];
  createItemVariantResponse: [
    Assert<Extends<z.infer<typeof variantResponseSchema>, ApiJsonResponse<"createItemVariant", 201>>>,
    Assert<Extends<ApiJsonResponse<"createItemVariant", 201>, z.infer<typeof variantResponseSchema>>>,
  ];
  updateItemVariantResponse: [
    Assert<Extends<z.infer<typeof variantResponseSchema>, ApiJsonResponse<"updateItemVariant">>>,
    Assert<Extends<ApiJsonResponse<"updateItemVariant">, z.infer<typeof variantResponseSchema>>>,
  ];
  deleteItemVariantResponse: [
    Assert<Extends<z.infer<typeof variantResponseSchema>, ApiJsonResponse<"deleteItemVariant">>>,
    Assert<Extends<ApiJsonResponse<"deleteItemVariant">, z.infer<typeof variantResponseSchema>>>,
  ];
  createItemVariantBody: [
    Assert<Extends<z.infer<typeof createItemVariantBodySchema>, ApiRequestBody<"createItemVariant">>>,
    Assert<Extends<ApiRequestBody<"createItemVariant">, z.infer<typeof createItemVariantBodySchema>>>,
  ];
  updateItemVariantBody: [
    Assert<Extends<z.infer<typeof updateItemVariantBodySchema>, ApiRequestBody<"updateItemVariant">>>,
    Assert<Extends<ApiRequestBody<"updateItemVariant">, z.infer<typeof updateItemVariantBodySchema>>>,
  ];
  getItemModifierGroups: [
    Assert<Extends<z.infer<typeof itemModifierGroupsResponseSchema>, ApiJsonResponse<"getItemModifierGroups">>>,
    Assert<Extends<ApiJsonResponse<"getItemModifierGroups">, z.infer<typeof itemModifierGroupsResponseSchema>>>,
  ];
  attachModifierGroupResponse: [
    Assert<Extends<z.infer<typeof itemModifierAttachmentResponseSchema>, ApiJsonResponse<"attachModifierGroup", 201>>>,
    Assert<Extends<ApiJsonResponse<"attachModifierGroup", 201>, z.infer<typeof itemModifierAttachmentResponseSchema>>>,
  ];
  detachModifierGroupResponse: [
    Assert<Extends<z.infer<typeof itemModifierAttachmentResponseSchema>, ApiJsonResponse<"detachModifierGroup">>>,
    Assert<Extends<ApiJsonResponse<"detachModifierGroup">, z.infer<typeof itemModifierAttachmentResponseSchema>>>,
  ];
  attachModifierGroupBody: [
    Assert<Extends<z.infer<typeof attachModifierGroupBodySchema>, ApiRequestBody<"attachModifierGroup">>>,
    Assert<Extends<ApiRequestBody<"attachModifierGroup">, z.infer<typeof attachModifierGroupBodySchema>>>,
  ];
  getAvailabilityWindows: [
    Assert<Extends<z.infer<typeof availabilityWindowsResponseSchema>, ApiJsonResponse<"getAvailabilityWindows">>>,
    Assert<Extends<ApiJsonResponse<"getAvailabilityWindows">, z.infer<typeof availabilityWindowsResponseSchema>>>,
  ];
  createAvailabilityWindowResponse: [
    Assert<Extends<z.infer<typeof availabilityWindowResponseSchema>, ApiJsonResponse<"createAvailabilityWindow", 201>>>,
    Assert<Extends<ApiJsonResponse<"createAvailabilityWindow", 201>, z.infer<typeof availabilityWindowResponseSchema>>>,
  ];
  deleteAvailabilityWindowResponse: [
    Assert<Extends<z.infer<typeof availabilityWindowResponseSchema>, ApiJsonResponse<"deleteAvailabilityWindow">>>,
    Assert<Extends<ApiJsonResponse<"deleteAvailabilityWindow">, z.infer<typeof availabilityWindowResponseSchema>>>,
  ];
  createAvailabilityWindowBody: [
    Assert<Extends<z.infer<typeof createAvailabilityWindowBodySchema>, ApiRequestBody<"createAvailabilityWindow">>>,
    Assert<Extends<ApiRequestBody<"createAvailabilityWindow">, z.infer<typeof createAvailabilityWindowBodySchema>>>,
  ];
  setSoldOutResponse: [
    Assert<Extends<z.infer<typeof itemResponseSchema>, ApiJsonResponse<"setSoldOut">>>,
    Assert<Extends<ApiJsonResponse<"setSoldOut">, z.infer<typeof itemResponseSchema>>>,
  ];
  restockMenuItemResponse: [
    Assert<Extends<z.infer<typeof itemResponseSchema>, ApiJsonResponse<"restockMenuItem">>>,
    Assert<Extends<ApiJsonResponse<"restockMenuItem">, z.infer<typeof itemResponseSchema>>>,
  ];
  setSoldOutBody: [
    Assert<Extends<z.infer<typeof setSoldOutBodySchema>, ApiRequestBody<"setSoldOut">>>,
    Assert<Extends<ApiRequestBody<"setSoldOut">, z.infer<typeof setSoldOutBodySchema>>>,
  ];
};

type CatalogSettingsChecks = {
  getTaxClasses: [
    Assert<Extends<z.infer<typeof taxClassesResponseSchema>, ApiJsonResponse<"getTaxClasses">>>,
    Assert<Extends<ApiJsonResponse<"getTaxClasses">, z.infer<typeof taxClassesResponseSchema>>>,
  ];
  getStations: [
    Assert<Extends<z.infer<typeof stationsResponseSchema>, ApiJsonResponse<"getStations">>>,
    Assert<Extends<ApiJsonResponse<"getStations">, z.infer<typeof stationsResponseSchema>>>,
  ];
};

type CatalogStationChecks = {
  getStations: [
    Assert<Extends<z.infer<typeof stationServiceStationsResponseSchema>, ApiJsonResponse<"getStations">>>,
    Assert<Extends<ApiJsonResponse<"getStations">, z.infer<typeof stationServiceStationsResponseSchema>>>,
  ];
  createStationResponse: [
    Assert<Extends<z.infer<typeof stationResponseSchema>, ApiJsonResponse<"createStation", 201>>>,
    Assert<Extends<ApiJsonResponse<"createStation", 201>, z.infer<typeof stationResponseSchema>>>,
  ];
  updateStationResponse: [
    Assert<Extends<z.infer<typeof stationResponseSchema>, ApiJsonResponse<"updateStation">>>,
    Assert<Extends<ApiJsonResponse<"updateStation">, z.infer<typeof stationResponseSchema>>>,
  ];
  deleteStationResponse: [
    Assert<Extends<z.infer<typeof stationResponseSchema>, ApiJsonResponse<"deleteStation">>>,
    Assert<Extends<ApiJsonResponse<"deleteStation">, z.infer<typeof stationResponseSchema>>>,
  ];
  createStationBody: [
    Assert<Extends<z.infer<typeof createStationBodySchema>, ApiRequestBody<"createStation">>>,
    Assert<Extends<ApiRequestBody<"createStation">, z.infer<typeof createStationBodySchema>>>,
  ];
  updateStationBody: [
    Assert<Extends<z.infer<typeof updateStationBodySchema>, ApiRequestBody<"updateStation">>>,
    Assert<Extends<ApiRequestBody<"updateStation">, z.infer<typeof updateStationBodySchema>>>,
  ];
  reorderStationsResponse: [
    Assert<Extends<z.infer<typeof stationServiceStationsResponseSchema>, ApiJsonResponse<"reorderStations">>>,
    Assert<Extends<ApiJsonResponse<"reorderStations">, z.infer<typeof stationServiceStationsResponseSchema>>>,
  ];
  reorderStationsBody: [
    Assert<Extends<z.infer<typeof reorderStationsBodySchema>, ApiRequestBody<"reorderStations">>>,
    Assert<Extends<ApiRequestBody<"reorderStations">, z.infer<typeof reorderStationsBodySchema>>>,
  ];
};

type CatalogModifierChecks = {
  getModifierGroups: [
    Assert<Extends<z.infer<typeof modifierGroupsResponseSchema>, ApiJsonResponse<"getModifierGroups">>>,
    Assert<Extends<ApiJsonResponse<"getModifierGroups">, z.infer<typeof modifierGroupsResponseSchema>>>,
  ];
  createModifierGroupResponse: [
    Assert<Extends<z.infer<typeof modifierGroupResponseSchema>, ApiJsonResponse<"createModifierGroup", 201>>>,
    Assert<Extends<ApiJsonResponse<"createModifierGroup", 201>, z.infer<typeof modifierGroupResponseSchema>>>,
  ];
  updateModifierGroupResponse: [
    Assert<Extends<z.infer<typeof modifierGroupResponseSchema>, ApiJsonResponse<"updateModifierGroup">>>,
    Assert<Extends<ApiJsonResponse<"updateModifierGroup">, z.infer<typeof modifierGroupResponseSchema>>>,
  ];
  archiveModifierGroupResponse: [
    Assert<Extends<z.infer<typeof modifierGroupResponseSchema>, ApiJsonResponse<"archiveModifierGroup">>>,
    Assert<Extends<ApiJsonResponse<"archiveModifierGroup">, z.infer<typeof modifierGroupResponseSchema>>>,
  ];
  getGroupModifiers: [
    Assert<Extends<z.infer<typeof modifiersResponseSchema>, ApiJsonResponse<"getGroupModifiers">>>,
    Assert<Extends<ApiJsonResponse<"getGroupModifiers">, z.infer<typeof modifiersResponseSchema>>>,
  ];
  createModifierResponse: [
    Assert<Extends<z.infer<typeof modifierResponseSchema>, ApiJsonResponse<"createModifier", 201>>>,
    Assert<Extends<ApiJsonResponse<"createModifier", 201>, z.infer<typeof modifierResponseSchema>>>,
  ];
  updateModifierResponse: [
    Assert<Extends<z.infer<typeof modifierResponseSchema>, ApiJsonResponse<"updateModifier">>>,
    Assert<Extends<ApiJsonResponse<"updateModifier">, z.infer<typeof modifierResponseSchema>>>,
  ];
  archiveModifierResponse: [
    Assert<Extends<z.infer<typeof modifierResponseSchema>, ApiJsonResponse<"archiveModifier">>>,
    Assert<Extends<ApiJsonResponse<"archiveModifier">, z.infer<typeof modifierResponseSchema>>>,
  ];
  getChildModifierGroups: [
    Assert<Extends<z.infer<typeof modifierGroupChildrenResponseSchema>, ApiJsonResponse<"getChildModifierGroups">>>,
    Assert<Extends<ApiJsonResponse<"getChildModifierGroups">, z.infer<typeof modifierGroupChildrenResponseSchema>>>,
  ];
  attachChildModifierGroupResponse: [
    Assert<Extends<z.infer<typeof modifierNestingResponseSchema>, ApiJsonResponse<"attachChildModifierGroup", 201>>>,
    Assert<Extends<ApiJsonResponse<"attachChildModifierGroup", 201>, z.infer<typeof modifierNestingResponseSchema>>>,
  ];
  detachChildModifierGroupResponse: [
    Assert<Extends<z.infer<typeof modifierNestingResponseSchema>, ApiJsonResponse<"detachChildModifierGroup">>>,
    Assert<Extends<ApiJsonResponse<"detachChildModifierGroup">, z.infer<typeof modifierNestingResponseSchema>>>,
  ];
  createModifierGroupBody: [
    Assert<Extends<z.infer<typeof createModifierGroupBodySchema>, ApiRequestBody<"createModifierGroup">>>,
    Assert<Extends<ApiRequestBody<"createModifierGroup">, z.infer<typeof createModifierGroupBodySchema>>>,
  ];
  updateModifierGroupBody: [
    Assert<Extends<z.infer<typeof updateModifierGroupBodySchema>, ApiRequestBody<"updateModifierGroup">>>,
    Assert<Extends<ApiRequestBody<"updateModifierGroup">, z.infer<typeof updateModifierGroupBodySchema>>>,
  ];
  createModifierBody: [
    Assert<Extends<z.infer<typeof createModifierBodySchema>, ApiRequestBody<"createModifier">>>,
    Assert<Extends<ApiRequestBody<"createModifier">, z.infer<typeof createModifierBodySchema>>>,
  ];
  updateModifierBody: [
    Assert<Extends<z.infer<typeof updateModifierBodySchema>, ApiRequestBody<"updateModifier">>>,
    Assert<Extends<ApiRequestBody<"updateModifier">, z.infer<typeof updateModifierBodySchema>>>,
  ];
  attachChildGroupBody: [
    Assert<Extends<z.infer<typeof attachChildGroupBodySchema>, ApiRequestBody<"attachChildModifierGroup">>>,
    Assert<Extends<ApiRequestBody<"attachChildModifierGroup">, z.infer<typeof attachChildGroupBodySchema>>>,
  ];
};

type FloorChecks = {
  getSections: [
    Assert<Extends<z.infer<typeof sectionsResponseSchema>, ApiJsonResponse<"getSections">>>,
    Assert<Extends<ApiJsonResponse<"getSections">, z.infer<typeof sectionsResponseSchema>>>,
  ];
  createSectionResponse: [
    Assert<Extends<z.infer<typeof sectionResponseSchema>, ApiJsonResponse<"createSection", 201>>>,
    Assert<Extends<ApiJsonResponse<"createSection", 201>, z.infer<typeof sectionResponseSchema>>>,
  ];
  updateSectionResponse: [
    Assert<Extends<z.infer<typeof sectionResponseSchema>, ApiJsonResponse<"updateSection">>>,
    Assert<Extends<ApiJsonResponse<"updateSection">, z.infer<typeof sectionResponseSchema>>>,
  ];
  deleteSectionResponse: [
    Assert<Extends<z.infer<typeof sectionResponseSchema>, ApiJsonResponse<"deleteSection">>>,
    Assert<Extends<ApiJsonResponse<"deleteSection">, z.infer<typeof sectionResponseSchema>>>,
  ];
  restoreSectionResponse: [
    Assert<Extends<z.infer<typeof sectionResponseSchema>, ApiJsonResponse<"restoreSection">>>,
    Assert<Extends<ApiJsonResponse<"restoreSection">, z.infer<typeof sectionResponseSchema>>>,
  ];
  createSectionBody: [
    Assert<Extends<z.infer<typeof createSectionBodySchema>, ApiRequestBody<"createSection">>>,
    Assert<Extends<ApiRequestBody<"createSection">, z.infer<typeof createSectionBodySchema>>>,
  ];
  updateSectionBody: [
    Assert<Extends<z.infer<typeof updateSectionBodySchema>, ApiRequestBody<"updateSection">>>,
    Assert<Extends<ApiRequestBody<"updateSection">, z.infer<typeof updateSectionBodySchema>>>,
  ];
  reorderSectionsResponse: [
    Assert<Extends<z.infer<typeof sectionsResponseSchema>, ApiJsonResponse<"reorderSections">>>,
    Assert<Extends<ApiJsonResponse<"reorderSections">, z.infer<typeof sectionsResponseSchema>>>,
  ];
  reorderSectionsBody: [
    Assert<Extends<z.infer<typeof reorderSectionsBodySchema>, ApiRequestBody<"reorderSections">>>,
    Assert<Extends<ApiRequestBody<"reorderSections">, z.infer<typeof reorderSectionsBodySchema>>>,
  ];
  getTables: [
    Assert<Extends<z.infer<typeof tablesResponseSchema>, ApiJsonResponse<"getTables">>>,
    Assert<Extends<ApiJsonResponse<"getTables">, z.infer<typeof tablesResponseSchema>>>,
  ];
  createTableResponse: [
    Assert<Extends<z.infer<typeof tableResponseSchema>, ApiJsonResponse<"createTable", 201>>>,
    Assert<Extends<ApiJsonResponse<"createTable", 201>, z.infer<typeof tableResponseSchema>>>,
  ];
  updateTableResponse: [
    Assert<Extends<z.infer<typeof tableResponseSchema>, ApiJsonResponse<"updateTable">>>,
    Assert<Extends<ApiJsonResponse<"updateTable">, z.infer<typeof tableResponseSchema>>>,
  ];
  deleteTableResponse: [
    Assert<Extends<z.infer<typeof tableResponseSchema>, ApiJsonResponse<"deleteTable">>>,
    Assert<Extends<ApiJsonResponse<"deleteTable">, z.infer<typeof tableResponseSchema>>>,
  ];
  restoreTableResponse: [
    Assert<Extends<z.infer<typeof tableResponseSchema>, ApiJsonResponse<"restoreTable">>>,
    Assert<Extends<ApiJsonResponse<"restoreTable">, z.infer<typeof tableResponseSchema>>>,
  ];
  createTableBody: [
    Assert<Extends<z.infer<typeof createTableBodySchema>, ApiRequestBody<"createTable">>>,
    Assert<Extends<ApiRequestBody<"createTable">, z.infer<typeof createTableBodySchema>>>,
  ];
  updateTableBody: [
    Assert<Extends<z.infer<typeof updateTableBodySchema>, ApiRequestBody<"updateTable">>>,
    Assert<Extends<ApiRequestBody<"updateTable">, z.infer<typeof updateTableBodySchema>>>,
  ];
  seatTableResponse: [
    Assert<Extends<z.infer<typeof tableResponseSchema>, ApiJsonResponse<"seatTable">>>,
    Assert<Extends<ApiJsonResponse<"seatTable">, z.infer<typeof tableResponseSchema>>>,
  ];
  transitionTableStateResponse: [
    Assert<Extends<z.infer<typeof tableResponseSchema>, ApiJsonResponse<"transitionTableState">>>,
    Assert<Extends<ApiJsonResponse<"transitionTableState">, z.infer<typeof tableResponseSchema>>>,
  ];
  mergeTablesResponse: [
    Assert<Extends<z.infer<typeof tableResponseSchema>, ApiJsonResponse<"mergeTables">>>,
    Assert<Extends<ApiJsonResponse<"mergeTables">, z.infer<typeof tableResponseSchema>>>,
  ];
  splitTableResponse: [
    Assert<Extends<z.infer<typeof tableResponseSchema>, ApiJsonResponse<"splitTable">>>,
    Assert<Extends<ApiJsonResponse<"splitTable">, z.infer<typeof tableResponseSchema>>>,
  ];
  seatTableBody: [
    Assert<Extends<z.infer<typeof seatTableBodySchema>, ApiRequestBody<"seatTable">>>,
    Assert<Extends<ApiRequestBody<"seatTable">, z.infer<typeof seatTableBodySchema>>>,
  ];
  transitionTableStateBody: [
    Assert<Extends<z.infer<typeof transitionTableStateBodySchema>, ApiRequestBody<"transitionTableState">>>,
    Assert<Extends<ApiRequestBody<"transitionTableState">, z.infer<typeof transitionTableStateBodySchema>>>,
  ];
  mergeTablesBody: [
    Assert<Extends<z.infer<typeof mergeTablesBodySchema>, ApiRequestBody<"mergeTables">>>,
    Assert<Extends<ApiRequestBody<"mergeTables">, z.infer<typeof mergeTablesBodySchema>>>,
  ];
};

type ReservationChecks = {
  getReservations: [
    Assert<Extends<z.infer<typeof reservationsResponseSchema>, ApiJsonResponse<"getReservations">>>,
    Assert<Extends<ApiJsonResponse<"getReservations">, z.infer<typeof reservationsResponseSchema>>>,
  ];
  createReservationResponse: [
    Assert<Extends<z.infer<typeof reservationResponseSchema>, ApiJsonResponse<"createReservation", 201>>>,
    Assert<Extends<ApiJsonResponse<"createReservation", 201>, z.infer<typeof reservationResponseSchema>>>,
  ];
  updateReservationResponse: [
    Assert<Extends<z.infer<typeof reservationResponseSchema>, ApiJsonResponse<"updateReservation">>>,
    Assert<Extends<ApiJsonResponse<"updateReservation">, z.infer<typeof reservationResponseSchema>>>,
  ];
  deleteReservationResponse: [
    Assert<Extends<z.infer<typeof reservationResponseSchema>, ApiJsonResponse<"deleteReservation">>>,
    Assert<Extends<ApiJsonResponse<"deleteReservation">, z.infer<typeof reservationResponseSchema>>>,
  ];
  seatReservationResponse: [
    Assert<Extends<z.infer<typeof reservationResponseSchema>, ApiJsonResponse<"seatReservation">>>,
    Assert<Extends<ApiJsonResponse<"seatReservation">, z.infer<typeof reservationResponseSchema>>>,
  ];
  createReservationBody: [
    Assert<Extends<z.infer<typeof createReservationBodySchema>, ApiRequestBody<"createReservation">>>,
    Assert<Extends<ApiRequestBody<"createReservation">, z.infer<typeof createReservationBodySchema>>>,
  ];
  updateReservationBody: [
    Assert<Extends<z.infer<typeof updateReservationBodySchema>, ApiRequestBody<"updateReservation">>>,
    Assert<Extends<ApiRequestBody<"updateReservation">, z.infer<typeof updateReservationBodySchema>>>,
  ];
  seatReservationBody: [
    Assert<Extends<z.infer<typeof seatReservationBodySchema>, ApiRequestBody<"seatReservation">>>,
    Assert<Extends<ApiRequestBody<"seatReservation">, z.infer<typeof seatReservationBodySchema>>>,
  ];
};

type InventoryIngredientChecks = {
  getIngredients: [
    Assert<Extends<z.infer<typeof ingredientsResponseSchema>, ApiJsonResponse<"getIngredients">>>,
    Assert<Extends<ApiJsonResponse<"getIngredients">, z.infer<typeof ingredientsResponseSchema>>>,
  ];
  createIngredientResponse: [
    Assert<Extends<z.infer<typeof ingredientResponseSchema>, ApiJsonResponse<"createIngredient", 201>>>,
    Assert<Extends<ApiJsonResponse<"createIngredient", 201>, z.infer<typeof ingredientResponseSchema>>>,
  ];
  updateIngredientResponse: [
    Assert<Extends<z.infer<typeof ingredientResponseSchema>, ApiJsonResponse<"updateIngredient">>>,
    Assert<Extends<ApiJsonResponse<"updateIngredient">, z.infer<typeof ingredientResponseSchema>>>,
  ];
  deleteIngredientResponse: [
    Assert<Extends<z.infer<typeof ingredientResponseSchema>, ApiJsonResponse<"deleteIngredient">>>,
    Assert<Extends<ApiJsonResponse<"deleteIngredient">, z.infer<typeof ingredientResponseSchema>>>,
  ];
  createIngredientBody: [
    Assert<Extends<z.infer<typeof createIngredientBodySchema>, ApiRequestBody<"createIngredient">>>,
    Assert<Extends<ApiRequestBody<"createIngredient">, z.infer<typeof createIngredientBodySchema>>>,
  ];
  updateIngredientBody: [
    Assert<Extends<z.infer<typeof updateIngredientBodySchema>, ApiRequestBody<"updateIngredient">>>,
    Assert<Extends<ApiRequestBody<"updateIngredient">, z.infer<typeof updateIngredientBodySchema>>>,
  ];
};

type InventorySupplierChecks = {
  getSuppliers: [
    Assert<Extends<z.infer<typeof suppliersResponseSchema>, ApiJsonResponse<"getSuppliers">>>,
    Assert<Extends<ApiJsonResponse<"getSuppliers">, z.infer<typeof suppliersResponseSchema>>>,
  ];
  createSupplierResponse: [
    Assert<Extends<z.infer<typeof supplierResponseSchema>, ApiJsonResponse<"createSupplier", 201>>>,
    Assert<Extends<ApiJsonResponse<"createSupplier", 201>, z.infer<typeof supplierResponseSchema>>>,
  ];
  updateSupplierResponse: [
    Assert<Extends<z.infer<typeof supplierResponseSchema>, ApiJsonResponse<"updateSupplier">>>,
    Assert<Extends<ApiJsonResponse<"updateSupplier">, z.infer<typeof supplierResponseSchema>>>,
  ];
  createSupplierBody: [
    Assert<Extends<z.infer<typeof createSupplierBodySchema>, ApiRequestBody<"createSupplier">>>,
    Assert<Extends<ApiRequestBody<"createSupplier">, z.infer<typeof createSupplierBodySchema>>>,
  ];
  updateSupplierBody: [
    Assert<Extends<z.infer<typeof updateSupplierBodySchema>, ApiRequestBody<"updateSupplier">>>,
    Assert<Extends<ApiRequestBody<"updateSupplier">, z.infer<typeof updateSupplierBodySchema>>>,
  ];
};

type InventoryStockChecks = {
  getStock: [
    Assert<Extends<z.infer<typeof stockResponseSchema>, ApiJsonResponse<"getStock">>>,
    Assert<Extends<ApiJsonResponse<"getStock">, z.infer<typeof stockResponseSchema>>>,
  ];
  getIngredientStock: [
    Assert<
      Extends<z.infer<typeof ingredientStockResponseSchema>, ApiJsonResponse<"getIngredientStock">>
    >,
    Assert<
      Extends<ApiJsonResponse<"getIngredientStock">, z.infer<typeof ingredientStockResponseSchema>>
    >,
  ];
};

type InventoryConversionChecks = {
  getConversions: [
    Assert<Extends<z.infer<typeof conversionsResponseSchema>, ApiJsonResponse<"getConversions">>>,
    Assert<Extends<ApiJsonResponse<"getConversions">, z.infer<typeof conversionsResponseSchema>>>,
  ];
  createConversionResponse: [
    Assert<Extends<z.infer<typeof conversionResponseSchema>, ApiJsonResponse<"createConversion", 201>>>,
    Assert<Extends<ApiJsonResponse<"createConversion", 201>, z.infer<typeof conversionResponseSchema>>>,
  ];
  deleteConversionResponse: [
    Assert<Extends<z.infer<typeof conversionResponseSchema>, ApiJsonResponse<"deleteConversion">>>,
    Assert<Extends<ApiJsonResponse<"deleteConversion">, z.infer<typeof conversionResponseSchema>>>,
  ];
  createConversionBody: [
    Assert<Extends<z.infer<typeof createConversionBodySchema>, ApiRequestBody<"createConversion">>>,
    Assert<Extends<ApiRequestBody<"createConversion">, z.infer<typeof createConversionBodySchema>>>,
  ];
  addSystemUnitConversion: [
    Assert<Extends<z.infer<typeof systemConversionsResponseSchema>, ApiJsonResponse<"addSystemUnitConversion">>>,
    Assert<Extends<ApiJsonResponse<"addSystemUnitConversion">, z.infer<typeof systemConversionsResponseSchema>>>,
  ];
};

type ActivityChecks = {
  getActivity: [
    Assert<Extends<z.infer<typeof activityResponseSchema>, ApiJsonResponse<"getActivity">>>,
    Assert<Extends<ApiJsonResponse<"getActivity">, z.infer<typeof activityResponseSchema>>>,
  ];
};

type InventoryMovementChecks = {
  recordWasteResponse: [
    Assert<Extends<z.infer<typeof movementResponseSchema>, ApiJsonResponse<"recordWaste", 201>>>,
    Assert<Extends<ApiJsonResponse<"recordWaste", 201>, z.infer<typeof movementResponseSchema>>>,
  ];

  recordAdjustmentResponse: [
    Assert<Extends<z.infer<typeof movementResponseSchema>, ApiJsonResponse<"recordAdjustment", 201>>>,
    Assert<Extends<ApiJsonResponse<"recordAdjustment", 201>, z.infer<typeof movementResponseSchema>>>,
  ];

  recordWasteBody: [
    Assert<Extends<z.infer<typeof recordWasteBodySchema>, ApiRequestBody<"recordWaste">>>,
    Assert<Extends<ApiRequestBody<"recordWaste">, z.infer<typeof recordWasteBodySchema>>>,
  ];

  recordAdjustmentBody: [
    Assert<Extends<z.infer<typeof recordAdjustmentBodySchema>, ApiRequestBody<"recordAdjustment">>>,
    Assert<Extends<ApiRequestBody<"recordAdjustment">, z.infer<typeof recordAdjustmentBodySchema>>>,
  ];
};

type InventoryParLevelChecks = {
  getParLevels: [
    Assert<Extends<z.infer<typeof parLevelsResponseSchema>, ApiJsonResponse<"getParLevels">>>,
    Assert<Extends<ApiJsonResponse<"getParLevels">, z.infer<typeof parLevelsResponseSchema>>>,
  ];

  replaceParLevelsResponse: [
    Assert<Extends<z.infer<typeof replaceParLevelsResponseSchema>, ApiJsonResponse<"replaceParLevels">>>,
    Assert<Extends<ApiJsonResponse<"replaceParLevels">, z.infer<typeof replaceParLevelsResponseSchema>>>,
  ];

  replaceParLevelsBody: [
    Assert<Extends<z.infer<typeof replaceParLevelsBodySchema>, ApiRequestBody<"replaceParLevels">>>,
    Assert<Extends<ApiRequestBody<"replaceParLevels">, z.infer<typeof replaceParLevelsBodySchema>>>,
  ];
};

type InventoryRecipeChecks = {
  getRecipes: [
    Assert<Extends<z.infer<typeof recipesResponseSchema>, ApiJsonResponse<"getRecipes">>>,
    Assert<Extends<ApiJsonResponse<"getRecipes">, z.infer<typeof recipesResponseSchema>>>,
  ];
  getRecipeResponse: [
    Assert<Extends<z.infer<typeof recipeResponseSchema>, ApiJsonResponse<"getRecipe">>>,
    Assert<Extends<ApiJsonResponse<"getRecipe">, z.infer<typeof recipeResponseSchema>>>,
  ];
  createRecipeResponse: [
    Assert<Extends<z.infer<typeof recipeResponseSchema>, ApiJsonResponse<"createRecipe", 201>>>,
    Assert<Extends<ApiJsonResponse<"createRecipe", 201>, z.infer<typeof recipeResponseSchema>>>,
  ];
  updateRecipeResponse: [
    Assert<Extends<z.infer<typeof recipeResponseSchema>, ApiJsonResponse<"updateRecipe">>>,
    Assert<Extends<ApiJsonResponse<"updateRecipe">, z.infer<typeof recipeResponseSchema>>>,
  ];
  createRecipeBody: [
    Assert<Extends<z.infer<typeof createRecipeBodySchema>, ApiRequestBody<"createRecipe">>>,
    Assert<Extends<ApiRequestBody<"createRecipe">, z.infer<typeof createRecipeBodySchema>>>,
  ];
  updateRecipeBody: [
    Assert<Extends<z.infer<typeof updateRecipeBodySchema>, ApiRequestBody<"updateRecipe">>>,
    Assert<Extends<ApiRequestBody<"updateRecipe">, z.infer<typeof updateRecipeBodySchema>>>,
  ];
};

type InventoryPurchaseOrderChecks = {
  getPurchaseOrders: [
    Assert<Extends<z.infer<typeof purchaseOrdersResponseSchema>, ApiJsonResponse<"getPurchaseOrders">>>,
    Assert<Extends<ApiJsonResponse<"getPurchaseOrders">, z.infer<typeof purchaseOrdersResponseSchema>>>,
  ];
  getPurchaseOrderResponse: [
    Assert<Extends<z.infer<typeof purchaseOrderResponseSchema>, ApiJsonResponse<"getPurchaseOrder">>>,
    Assert<Extends<ApiJsonResponse<"getPurchaseOrder">, z.infer<typeof purchaseOrderResponseSchema>>>,
  ];
  createPurchaseOrderResponse: [
    Assert<Extends<z.infer<typeof purchaseOrderResponseSchema>, ApiJsonResponse<"createPurchaseOrder", 201>>>,
    Assert<Extends<ApiJsonResponse<"createPurchaseOrder", 201>, z.infer<typeof purchaseOrderResponseSchema>>>,
  ];
  updatePurchaseOrderResponse: [
    Assert<Extends<z.infer<typeof purchaseOrderResponseSchema>, ApiJsonResponse<"updatePurchaseOrder">>>,
    Assert<Extends<ApiJsonResponse<"updatePurchaseOrder">, z.infer<typeof purchaseOrderResponseSchema>>>,
  ];
  receivePurchaseOrderResponse: [
    Assert<Extends<z.infer<typeof purchaseOrderResponseSchema>, ApiJsonResponse<"receivePurchaseOrder">>>,
    Assert<Extends<ApiJsonResponse<"receivePurchaseOrder">, z.infer<typeof purchaseOrderResponseSchema>>>,
  ];
  sendPurchaseOrderResponse: [
    Assert<Extends<z.infer<typeof transitionResponseSchema>, ApiJsonResponse<"sendPurchaseOrder">>>,
    Assert<Extends<ApiJsonResponse<"sendPurchaseOrder">, z.infer<typeof transitionResponseSchema>>>,
  ];
  closePurchaseOrderResponse: [
    Assert<Extends<z.infer<typeof transitionResponseSchema>, ApiJsonResponse<"closePurchaseOrder">>>,
    Assert<Extends<ApiJsonResponse<"closePurchaseOrder">, z.infer<typeof transitionResponseSchema>>>,
  ];
  cancelPurchaseOrderResponse: [
    Assert<Extends<z.infer<typeof transitionResponseSchema>, ApiJsonResponse<"cancelPurchaseOrder">>>,
    Assert<Extends<ApiJsonResponse<"cancelPurchaseOrder">, z.infer<typeof transitionResponseSchema>>>,
  ];
  createPurchaseOrderBody: [
    Assert<Extends<z.infer<typeof createPurchaseOrderBodySchema>, ApiRequestBody<"createPurchaseOrder">>>,
    Assert<Extends<ApiRequestBody<"createPurchaseOrder">, z.infer<typeof createPurchaseOrderBodySchema>>>,
  ];
  updatePurchaseOrderBody: [
    Assert<Extends<z.infer<typeof updatePurchaseOrderBodySchema>, ApiRequestBody<"updatePurchaseOrder">>>,
    Assert<Extends<ApiRequestBody<"updatePurchaseOrder">, z.infer<typeof updatePurchaseOrderBodySchema>>>,
  ];
  receivePurchaseOrderBody: [
    Assert<Extends<z.infer<typeof receivePurchaseOrderBodySchema>, ApiRequestBody<"receivePurchaseOrder">>>,
    Assert<Extends<ApiRequestBody<"receivePurchaseOrder">, z.infer<typeof receivePurchaseOrderBodySchema>>>,
  ];
};

export type ContractChecks = [
  WorkspaceChecks,
  PermissionsChecks,
  UserChecks,
  OrganizationChecks,
  InvitationChecks,
  SignInChecks,
  SignUpChecks,
  CatalogCategoryChecks,
  CatalogItemChecks,
  CatalogSettingsChecks,
  CatalogStationChecks,
  CatalogModifierChecks,
  FloorChecks,
  ReservationChecks,
  InventoryIngredientChecks,
  InventorySupplierChecks,
  InventoryConversionChecks,
  InventoryStockChecks,
  InventoryMovementChecks,
  InventoryParLevelChecks,
  InventoryRecipeChecks,
  InventoryPurchaseOrderChecks,
  ActivityChecks,
];
