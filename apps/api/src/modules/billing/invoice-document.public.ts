/**
 * The invoice PDF's export surface: the module alone,
 * which `AppModule` imports. Apart from `billing.public.ts` on purpose: it reaches `FileModule`,
 * which reaches `billing.public.ts` — one surface for both would close an import cycle.
 */
export { InvoiceDocumentModule } from './invoice-document.module';
