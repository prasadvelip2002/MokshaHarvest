export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: string[];
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  displayOrder: number;
  productCount: number;
}

export interface ProductVariant {
  id: string;
  sku: string;
  weight: number;
  weightUnit: string;
  variantLabel: string;
  packagingType: string;
  mrp: number;
  sellingPrice: number;
  discountAmount: number;
  discountPercent: number;
  taxRatePercent: number;
  hsnCode?: string;
  imageUrl?: string;
  isActive: boolean;
  availableStock: number;
  lowStockThreshold: number;
  isInStock: boolean;
  isLowStock: boolean;
  isDemoPrice: boolean;
}

export interface ProductImage {
  id: string;
  imageUrl: string;
  altText: string;
  imageType: string;
  isPrimary: boolean;
  displayOrder: number;
  isClientApproved: boolean;
}

export interface ProductIngredient {
  id: string;
  name: string;
  percentageOrNote?: string;
  displayOrder: number;
  isPrimaryIngredient: boolean;
}

export interface ProductNutrition {
  id: string;
  servingSize: string;
  nutrientName: string;
  value: string;
  unit?: string;
  dailyValuePercent?: string;
  isVerifiedByClient: boolean;
}

export interface ProductAllergen {
  id: string;
  allergenName: string;
  severityNote?: string;
  isMayContain: boolean;
}

export interface ProductReview {
  id: string;
  reviewerName: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  adminReply?: string;
  createdAtUtc: string;
}

export interface ProductSummary {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  categoryName: string;
  categorySlug: string;
  primaryImageUrl: string;
  startingPrice: number;
  startingMrp?: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isVegetarian: boolean;
  averageRating: number;
  reviewCount: number;
  isInStock: boolean;
  variants: ProductVariant[];
}

export interface ProductDetail {
  id: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  howToUse?: string;
  storageInstructions?: string;
  shelfLife?: string;
  manufacturerDetails?: string;
  countryOfOrigin: string;
  isVegetarian: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  metaTitle?: string;
  metaDescription?: string;
  averageRating: number;
  reviewCount: number;
  complianceReviewStatus: string;
  complianceNotes?: string;
  variants: ProductVariant[];
  images: ProductImage[];
  ingredients: ProductIngredient[];
  nutritionFacts: ProductNutrition[];
  allergens: ProductAllergen[];
  reviews: ProductReview[];
  relatedProducts: ProductSummary[];
}

export interface CartItem {
  id: string;
  productId: string;
  productVariantId: string;
  productName: string;
  productSlug: string;
  variantLabel: string;
  packagingType: string;
  sku: string;
  imageUrl: string;
  quantity: number;
  unitMrp: number;
  unitPrice: number;
  taxRatePercent: number;
  taxAmount: number;
  lineTotal: number;
  availableStock: number;
  isInStock: boolean;
}

export interface Cart {
  id: string;
  appliedCouponCode?: string | null;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingEstimate: number;
  totalAmount: number;
  totalItems: number;
  items: CartItem[];
}

export interface WishlistItem {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  categoryName: string;
  imageUrl: string;
  preferredVariantId?: string;
  preferredVariantLabel?: string;
  price: number;
  mrp?: number;
  isInStock: boolean;
}

export interface Wishlist {
  id: string;
  items: WishlistItem[];
}

export interface AuthSession {
  userId: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  roles: string[];
  accessToken: string;
  accessTokenExpiresAtUtc: string;
}

export interface Address {
  id: string;
  fullName: string;
  mobileNumber: string;
  email: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  district: string;
  state: string;
  pinCode: string;
  country: string;
  addressType: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
}

export interface OrderItemPreview {
  productId: string;
  productVariantId: string;
  productName: string;
  productSlug: string;
  variantLabel: string;
  quantity: number;
  lineTotalAmount: number;
  imageUrl?: string | null;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  totalAmount: number;
  itemCount: number;
  createdAtUtc: string;
  items?: OrderItemPreview[];
}

export interface OrderDetail {
  id: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  currency: string;
  subtotalAmount: number;
  discountAmount: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  couponCode?: string;
  shippingAddress: Address;
  billingAddress: Address;
  customerNotes?: string;
  cancellationReason?: string;
  createdAtUtc: string;
  confirmedAtUtc?: string;
  deliveredAtUtc?: string;
  items: {
    id: string;
    productId: string;
    productVariantId: string;
    productName: string;
    variantLabel: string;
    sku: string;
    packagingType: string;
    quantity: number;
    unitMrp: number;
    unitPrice: number;
    taxRatePercent: number;
    taxAmount: number;
    lineTotalAmount: number;
  }[];
  statusHistory: {
    fromStatus: string;
    toStatus: string;
    notes?: string;
    changedByName: string;
    createdAtUtc: string;
  }[];
  shipment?: {
    courierName: string;
    trackingNumber: string;
    trackingUrl?: string;
    shippedAtUtc?: string;
    estimatedDeliveryAtUtc?: string;
    deliveredAtUtc?: string;
  } | null;
}

export interface PublicStoreSettings {
  brandName: string;
  tagline: string;
  brandMessage: string;
  whatsAppNumber: string;
  instagramHandle: string;
  instagramUrl: string;
  businessAddress?: string | null;
  supportEmail?: string | null;
  fssaiLicenseNumber?: string | null;
  gstin?: string | null;
  manufacturerDetails?: string | null;
  announcements: string[];
  codEnabled: boolean;
  defaultFreeShippingThreshold: number;
}
