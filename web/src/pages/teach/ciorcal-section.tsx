// Ciorcal cainte: the conversation circle that runs itself. Its dashboard is a standalone page the
// hub serves (/ciorcal/manage), framed here the way the live classroom's console is, so setting one
// up, watching it and downloading its summary all happen inside the teacher console.
import { DuoButton } from "@/components/app/duo";
import { ArrowLeft } from "@/components/app/ic";

export const CiorcalSection = () => (
    <div className="flex h-[calc(100dvh-4rem)] flex-col bg-primary">
        <div className="flex flex-wrap items-center gap-2 border-b-2 border-secondary px-3 py-2 md:px-4">
            <DuoButton color="ghost" size="xs" href="/teach" iconLeading={ArrowLeft}>
                Console sections
            </DuoButton>
            <h1 className="text-md font-bold text-primary">Ciorcal Cainte</h1>
            <a
                href="/ciorcal"
                target="_blank"
                rel="noreferrer"
                className="ml-auto inline-flex h-9 items-center rounded-2xl border-2 border-b-4 border-secondary bg-primary px-3 text-xs font-bold tracking-[0.8px] text-brand-secondary uppercase hover:bg-primary_hover"
            >
                Open the joining page
            </a>
        </div>
        <iframe title="Ciorcal Cainte" src="/ciorcal/manage?embed=1" className="min-h-0 w-full flex-1 border-0" />
    </div>
);
