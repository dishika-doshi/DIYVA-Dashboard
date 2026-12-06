import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";

const pageLimitOptions = [10, 25, 50, 100];

const Pagination = ({
    currentPage,
    totalPages,
    onPageChange,
    itemsPerPage,
    onItemsPerPageChange,
    totalItems,
    showing,
}) => {
    const handlePrev = () => {
        if (currentPage > 1) onPageChange(currentPage - 1);
    };
    const handleNext = () => {
        if (currentPage < totalPages) onPageChange(currentPage + 1);
    };

    return (
        <div className="dx-divider tw-flex tw-flex-wrap tw-items-center tw-justify-between tw-gap-3 tw-border-t tw-px-4 tw-py-3">
            <span className="dx-text-2 tw-text-[13px]">
                Showing <b className="dx-title tw-font-semibold">{showing}</b> of <b className="dx-title tw-font-semibold">{totalItems}</b>
            </span>

            <div className="tw-flex tw-items-center tw-gap-3">
                <div className="tw-relative">
                    <select
                        value={itemsPerPage}
                        onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
                        aria-label="Rows per page"
                        className="dx-input"
                        style={{ height: 34, width: "auto", fontSize: 13, paddingLeft: 10, paddingRight: 28, borderRadius: 10 }}
                    >
                        {pageLimitOptions.map((limit) => (
                            <option key={limit} value={limit}>{limit} / page</option>
                        ))}
                    </select>
                    <ChevronDown size={13} className="dx-text-3 tw-pointer-events-none tw-absolute tw-right-2.5 tw-top-1/2 -tw-translate-y-1/2" />
                </div>

                <div className="tw-flex tw-items-center tw-gap-1">
                    <button onClick={handlePrev} disabled={currentPage === 1} aria-label="Previous page" className="dx-icon-btn disabled:tw-opacity-35">
                        <ChevronLeft size={18} />
                    </button>
                    <span className="dx-title tw-relative tw-flex tw-h-8 tw-min-w-[64px] tw-items-center tw-justify-center tw-overflow-hidden tw-rounded-lg tw-px-2 tw-text-[13px] tw-font-semibold tw-tabular-nums" style={{ background: "var(--brand-soft)" }}>
                        <AnimatePresence mode="popLayout" initial={false}>
                            <motion.span
                                key={currentPage}
                                initial={{ y: 12, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                exit={{ y: -12, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                style={{ color: "var(--brand)" }}
                            >
                                {currentPage}
                            </motion.span>
                        </AnimatePresence>
                        <span className="dx-text-3 tw-ml-1 tw-font-medium">/ {Math.max(totalPages, 1)}</span>
                    </span>
                    <button onClick={handleNext} disabled={currentPage === totalPages || totalPages === 0} aria-label="Next page" className="dx-icon-btn disabled:tw-opacity-35">
                        <ChevronRight size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Pagination;
