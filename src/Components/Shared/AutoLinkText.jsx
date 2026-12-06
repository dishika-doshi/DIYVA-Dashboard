import React from "react";

const AutoLinkText = ({ text }) => {
    // Regular expression to detect URLs
    const urlRegex = /(https?:\/\/[^\s]+)/g;

    // Split text by URLs while keeping them for mapping
    const parts = text.split(urlRegex);

    return (
        <>
            {parts.map((part, index) =>
                urlRegex.test(part) ? (
                    <a
                        key={index}
                        href={part}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tw-text-blue-600 tw-underline hover:tw-text-blue-800 tw-font-medium"
                    >
                        {part}
                    </a>
                ) : (
                    <span key={index}>{part}</span>
                )
            )}
        </>
    );
};

export default AutoLinkText;