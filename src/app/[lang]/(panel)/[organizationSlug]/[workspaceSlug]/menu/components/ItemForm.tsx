"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { ImageIcon, Loader2Icon, TrashIcon, UploadIcon } from "lucide-react";
import { toast } from "sonner";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { cn } from "@/lib/utils";
import {
  minorUnitsToInputString,
  parseMinorUnits,
} from "@/lib/format-money";
import { getStaticAssetUrl } from "@/lib/static-url";
import { CurrencyInput } from "@/components/currency-input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import {
  createMenuItemFormSchema,
  itemImageFileSchema,
} from "../schemas/catalog-item-schema";
import type {
  CreateMenuItemBody,
  MenuItem,
  MenuItemFormValues,
} from "../schemas/catalog-item-schema";
import {
  CATALOG_CATEGORIES_PATH,
  getCategories,
} from "../services/catalog-category-service";
import {
  CATALOG_ITEMS_PATH,
  createMenuItem,
  deleteMenuItemImage,
  getCreateMenuItemErrorStatus,
  getDeleteMenuItemImageErrorStatus,
  getUpdateMenuItemErrorStatus,
  getUpdateMenuItemImageErrorStatus,
  updateMenuItem,
  updateMenuItemImage,
} from "../services/catalog-item-service";
import {
  CATALOG_STATIONS_PATH,
  getStations,
} from "../services/catalog-settings-service";
import {
  CATALOG_TAX_CLASSES_PATH,
  getTaxClasses,
} from "../services/catalog-settings-service";
type ItemFormProps = {
  /** The item to edit, or `null` to create a new one. */
  item: MenuItem | null;
  dictionary: MenuDictionary["items"];
  /** The active workspace's currency and minor-unit exponent for the price field. */
  workspaceCurrency: string;
  workspaceMinorUnits: number;
  onSuccess?: () => void;
  /**
   * Rendered at the inline start of the footer, before the submit button —
   * the host dialog's secondary affordance (e.g. the history button).
   */
  footerLeading?: React.ReactNode;
  /**
   * When hosted in the create/edit dialog the form fills the dialog height:
   * the fields scroll and the submit button stays pinned in a sticky footer.
   */
} & React.ComponentProps<"form">;

function toFormValues(
  item: MenuItem | null,
  minorUnits: number,
): MenuItemFormValues {
  return {
    name: item?.name ?? "",
    description: item?.description ?? "",
    price: item ? minorUnitsToInputString(item.basePrice, minorUnits) : "",
    categoryId: item?.categoryId ?? "",
    taxClassId: item?.taxClassId ?? "",
    stationId: item?.stationId ?? "",
  };
}

/** An empty description or reference id means "cleared" and is sent as `null`. */
function toBody(
  values: MenuItemFormValues,
  basePrice: number,
): CreateMenuItemBody {
  return {
    name: values.name,
    description: values.description ? values.description : null,
    categoryId: values.categoryId ? values.categoryId : null,
    basePrice,
    taxClassId: values.taxClassId ? values.taxClassId : null,
    stationId: values.stationId ? values.stationId : null,
  };
}

function ItemForm({
  item,
  dictionary,
  workspaceCurrency,
  workspaceMinorUnits,
  onSuccess,
  footerLeading,
  className,
  ...props
}: ItemFormProps) {
  const queryClient = useQueryClient();
  const isCreateMode = item === null;
  const formMessages = dictionary.form.messages;
  const removeImageConfirm = dictionary.form.image.removeConfirm;
  const [removeImageOpen, setRemoveImageOpen] = React.useState(false);

  const schema = React.useMemo(
    () => createMenuItemFormSchema(formMessages, workspaceMinorUnits),
    [formMessages, workspaceMinorUnits],
  );

  const form = useForm<MenuItemFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(item, workspaceMinorUnits),
    resetOptions: { keepDirtyValues: true },
  });

  // Create mode only: when off, a successful save clears the name,
  // description and price and refocuses the name field so items can be
  // entered back to back.
  const [closeAfterSave, setCloseAfterSave] = React.useState(true);

  // Reference lists for the selects. The categories query is shared with the
  // list page's filter (same cache key), so opening the dialog is free.
  const categoriesQuery = useQuery({
    queryKey: [CATALOG_CATEGORIES_PATH],
    queryFn: getCategories,
  });
  const taxClassesQuery = useQuery({
    queryKey: [CATALOG_TAX_CLASSES_PATH],
    queryFn: getTaxClasses,
  });
  const stationsQuery = useQuery({
    queryKey: [CATALOG_STATIONS_PATH],
    queryFn: getStations,
  });

  const categoryItems = React.useMemo(() => {
    const categories = categoriesQuery.data?.categories ?? [];

    return [
      { value: "", label: dictionary.form.category.none },
      ...categories.map((category) => ({
        value: category.id,
        label: category.name,
      })),
    ];
  }, [categoriesQuery.data, dictionary]);

  const taxClassItems = React.useMemo(() => {
    const taxClasses = taxClassesQuery.data?.taxClasses ?? [];

    return [
      { value: "", label: dictionary.form.taxClass.default },
      ...taxClasses.map((taxClass) => ({
        value: taxClass.id,
        label: taxClass.name,
      })),
    ];
  }, [taxClassesQuery.data, dictionary]);

  const stationItems = React.useMemo(() => {
    const stations = stationsQuery.data?.stations ?? [];

    return [
      { value: "", label: dictionary.form.station.none },
      ...stations.map((station) => ({
        value: station.id,
        label: station.name,
      })),
    ];
  }, [stationsQuery.data, dictionary]);

  const mutation = useMutation({
    mutationFn: (body: CreateMenuItemBody) =>
      isCreateMode
        ? createMenuItem(body)
        : updateMenuItem(item.id, body),
    onSuccess: (data) => {
      if (!data.item) {
        queryClient.invalidateQueries({ queryKey: [CATALOG_ITEMS_PATH] });
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({ queryKey: [CATALOG_ITEMS_PATH] });

      toast.success(
        isCreateMode ? dictionary.toasts.created : dictionary.toasts.updated,
      );

      // "Close after save" off in create mode: keep the dialog open for the
      // next item — clear name/description/price, keep the category, tax
      // class and station, focus the name.
      if (isCreateMode && !closeAfterSave) {
        form.reset(
          {
            name: "",
            description: "",
            price: "",
            categoryId: form.getValues("categoryId"),
            taxClassId: form.getValues("taxClassId"),
            stationId: form.getValues("stationId"),
          },
          // keepFieldsRef preserves the field registrations (setFocus reads
          // them) and keepDefaultValues makes the cleared state the new
          // pristine baseline, so the submit button re-disables until the
          // next item is typed.
          { keepFieldsRef: true, keepDefaultValues: true, keepDirty: false, keepDirtyValues: false }
        );
        form.setFocus("name", { shouldSelect: true });

        return;
      }

      onSuccess?.();
    },
    onError: (error) => {
      const status = isCreateMode
        ? getCreateMenuItemErrorStatus(error)
        : getUpdateMenuItemErrorStatus(error);

      if (status === 404) {
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);

        return;
      }

      toast.error(dictionary.toasts.errors.generic);
    },
  });

  const imageInputRef = React.useRef<HTMLInputElement>(null);

  const imageMutation = useMutation({
    mutationFn: ({ itemId, file }: { itemId: string; file: File }) =>
      updateMenuItemImage(itemId, file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CATALOG_ITEMS_PATH] });
      toast.success(dictionary.toasts.imageUpdated);
    },
    onError: (error) => {
      const status = getUpdateMenuItemImageErrorStatus(error);

      if (status === 404) {
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);

        return;
      }

      if (status === 400) {
        toast.error(dictionary.toasts.errors.invalidImage);

        return;
      }

      toast.error(dictionary.toasts.errors.generic);
    },
  });

  function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset so selecting the same file again re-triggers the change event.
    event.target.value = "";

    if (!item || !file) return;

    // Mirror the engine's multipart validation client-side: png, jpeg, or
    // webp up to 2 MB, so an unsupported file never leaves the browser.
    const parsed = itemImageFileSchema.safeParse(file);

    if (!parsed.success) {
      toast.error(dictionary.toasts.errors.invalidImage);

      return;
    }

    imageMutation.mutate({ itemId: item.id, file: parsed.data });
  }

  const deleteImageMutation = useMutation({
    mutationFn: (itemId: string) => deleteMenuItemImage(itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CATALOG_ITEMS_PATH] });
      toast.success(dictionary.toasts.imageDeleted);
    },
    onError: (error) => {
      const status = getDeleteMenuItemImageErrorStatus(error);

      if (status === 404) {
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);

        return;
      }

      toast.error(dictionary.toasts.errors.generic);
    },
  });

  function handleImageRemove() {
    // The remove button is only rendered in edit mode, but guard anyway.
    if (!item) return;

    setRemoveImageOpen(true);
  }

  const isNameInvalid = form.formState.errors.name !== undefined;
  const isDescriptionInvalid = form.formState.errors.description !== undefined;
  const isPriceInvalid = form.formState.errors.price !== undefined;
  // The confirm button stays disabled until the form data actually differs
  // from the initially rendered values (RHF `isDirty`).
  const isDirty = form.formState.isDirty;
  const isImagePending = imageMutation.isPending;
  const isImageRemoving = deleteImageMutation.isPending;
  // Either image mutation in flight disables both image buttons.
  const isImageBusy = isImagePending || isImageRemoving;
  return (
    <>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => {
          const basePrice = parseMinorUnits(values.price, workspaceMinorUnits);

          if (basePrice === null) return;

          mutation.mutate(toBody(values, basePrice));
        })}
        className={cn(
          "flex min-h-0 flex-1 flex-col gap-0 overflow-hidden",
          className,
        )}
        {...props}
      >
        <FieldGroup className="min-h-0 flex-1 gap-4 overflow-x-hidden overflow-y-auto p-6">
          {!isCreateMode ? (
            <Field>
              <FieldLabel htmlFor="menu-item-image">
                {dictionary.form.image.label}
              </FieldLabel>
              <div className="flex flex-col items-center gap-4">
                <Avatar className="size-32">
                  {item.image ? (
                    <AvatarImage
                      src={getStaticAssetUrl(item.image)}
                      alt={item.name}
                    />
                  ) : null}
                  <AvatarFallback
                    aria-label={dictionary.list.noImage}
                    className="text-muted-foreground"
                  >
                    <ImageIcon className="size-8" />
                  </AvatarFallback>
                </Avatar>
                <Input
                  ref={imageInputRef}
                  id="menu-item-image"
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={handleImageChange}
                  disabled={isImageBusy}
                />
                <div className="flex items-center gap-2">
                  {item.image ? (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="w-32"
                      disabled={isImageBusy || !item.image}
                      onClick={handleImageRemove}
                    >
                      <TrashIcon />
                      {dictionary.form.image.remove}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    className="w-32"
                    disabled={isImageBusy}
                    onClick={() => imageInputRef.current?.click()}
                  >
                    {isImagePending ? (
                      <Loader2Icon className="animate-spin" />
                    ) : (
                      <UploadIcon />
                    )}
                    {isImagePending
                      ? dictionary.form.image.uploading
                      : dictionary.form.image.upload}
                  </Button>
                </div>
                <FieldDescription className="text-center">
                  {dictionary.form.image.hint}
                </FieldDescription>
              </div>
            </Field>
          ) : null}
          <Field data-invalid={isNameInvalid ? "" : undefined}>
            <FieldLabel htmlFor="menu-item-name">
              {dictionary.form.name.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="name"
              render={({ field }) => (
                <Input
                  id="menu-item-name"
                  placeholder={dictionary.form.name.placeholder}
                  aria-invalid={isNameInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isNameInvalid ? (
              <FieldError errors={[form.formState.errors.name]} />
            ) : null}
          </Field>
          <Field data-invalid={isDescriptionInvalid ? "" : undefined}>
            <FieldLabel htmlFor="menu-item-description">
              {dictionary.form.description.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="description"
              render={({ field }) => (
                <Input
                  id="menu-item-description"
                  placeholder={dictionary.form.description.placeholder}
                  aria-invalid={isDescriptionInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isDescriptionInvalid ? (
              <FieldError errors={[form.formState.errors.description]} />
            ) : null}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={isPriceInvalid ? "" : undefined}>
              <FieldLabel htmlFor="menu-item-price">
                {dictionary.form.price.label}
              </FieldLabel>
              <Controller
                control={form.control}
                name="price"
                render={({ field }) => (
                  <CurrencyInput
                    id="menu-item-price"
                    currency={workspaceCurrency}
                    minorUnits={workspaceMinorUnits}
                    allowNegative={false}
                    placeholder={dictionary.form.price.placeholder}
                    aria-invalid={isPriceInvalid}
                    disabled={mutation.isPending}
                    value={field.value}
                    onValueChange={(values) => field.onChange(values.value)}
                  />
                )}
              />
              {isPriceInvalid ? (
                <FieldError errors={[form.formState.errors.price]} />
              ) : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="menu-item-category">
                {dictionary.form.category.label}
              </FieldLabel>
              <Controller
                control={form.control}
                name="categoryId"
                render={({ field }) => (
                  <Select
                    items={categoryItems}
                    value={field.value}
                    onValueChange={(value) => field.onChange(value ?? "")}
                    disabled={mutation.isPending}
                  >
                    <SelectTrigger
                      id="menu-item-category"
                      aria-label={dictionary.form.category.label}
                      className="w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categoryItems.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="menu-item-tax-class">
                {dictionary.form.taxClass.label}
              </FieldLabel>
              <Controller
                control={form.control}
                name="taxClassId"
                render={({ field }) => (
                  <Select
                    items={taxClassItems}
                    value={field.value}
                    onValueChange={(value) => field.onChange(value ?? "")}
                    disabled={mutation.isPending || taxClassesQuery.isPending}
                  >
                    <SelectTrigger
                      id="menu-item-tax-class"
                      aria-label={dictionary.form.taxClass.label}
                      className="w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {taxClassItems.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="menu-item-station">
                {dictionary.form.station.label}
              </FieldLabel>
              <Controller
                control={form.control}
                name="stationId"
                render={({ field }) => (
                  <Select
                    items={stationItems}
                    value={field.value}
                    onValueChange={(value) => field.onChange(value ?? "")}
                    disabled={mutation.isPending || stationsQuery.isPending}
                  >
                    <SelectTrigger
                      id="menu-item-station"
                      aria-label={dictionary.form.station.label}
                      className="w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {stationItems.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          </div>
          {isCreateMode ? (
            <Field>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor="menu-item-close-after-save">
                  {dictionary.form.closeAfterSave.label}
                </FieldLabel>
                <Switch
                  id="menu-item-close-after-save"
                  checked={closeAfterSave}
                  onCheckedChange={(checked) => setCloseAfterSave(checked)}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {dictionary.form.closeAfterSave.description}
              </p>
            </Field>
          ) : null}
        </FieldGroup>
        <DialogFooter className="shrink-0 border-t p-2">
          {footerLeading ? <div className="me-auto">{footerLeading}</div> : null}
          <Button
            type="submit"
            className="sm:min-w-32"
            disabled={mutation.isPending || !isDirty}
          >
            {mutation.isPending ? <Spinner /> : null}
            {isCreateMode
              ? dictionary.form.submitLabel.create
              : dictionary.form.submitLabel.edit}
          </Button>
        </DialogFooter>
      </form>
      <AlertDialog open={removeImageOpen} onOpenChange={setRemoveImageOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <TrashIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>{removeImageConfirm.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {removeImageConfirm.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isImageRemoving}>
              {removeImageConfirm.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              type="button"
              variant="destructive"
              disabled={isImageRemoving}
              onClick={() => {
                if (!item) return;

                deleteImageMutation.mutate(item.id, {
                  onSuccess: () => setRemoveImageOpen(false),
                });
              }}
            >
              {isImageRemoving ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <TrashIcon />
              )}
              {removeImageConfirm.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export type { ItemFormProps };
export { ItemForm };
