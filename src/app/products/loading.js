import { ProductsPageSkeleton } from '@/components/module/Products/Components/ProductsPageSkeleton';

// Shown at once while /products loads after a click, instead of a frozen page.
export default function Loading() {
    return <ProductsPageSkeleton />;
}
