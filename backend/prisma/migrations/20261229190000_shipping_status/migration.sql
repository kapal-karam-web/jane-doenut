CREATE TYPE "ShippingStatus" AS ENUM (
    'PENDING',
    'PREPARING',
    'READY',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'CANCELLED'
);

ALTER TABLE "Order"
ADD COLUMN "shippingStatus" "ShippingStatus" NOT NULL DEFAULT 'PENDING';
