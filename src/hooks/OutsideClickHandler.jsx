// import React, { useRef, useEffect } from 'react';

// const OutsideClickHandler = ({ children, onOutsideClick }) => {
//   const wrapperRef = useRef(null);

//   useEffect(() => {
//     const handleClickOutside = (event) => {
//       if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
//         onOutsideClick();
//       }
//     };

//     document.addEventListener('mousedown', handleClickOutside);
//     return () => {
//       document.removeEventListener('mousedown', handleClickOutside);
//     };
//   }, [onOutsideClick]);

//   return <div ref={wrapperRef} style={{ display: 'contents' }}>{children}</div>;
// };

// export default OutsideClickHandler;




import React, { useRef, useEffect } from 'react';

const OutsideClickHandler = ({ children, onOutsideClick, triggerRef }) => {
  const wrapperRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      // Ignore clicks on the trigger element
      if (triggerRef && triggerRef.current && triggerRef.current.contains(event.target)) {
        return;
      }

      // Ignore clicks on toast messages
      if (event.target.closest('.Toastify__toast-container')) {
        return;
      }

      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        onOutsideClick();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [onOutsideClick, triggerRef]);

  return <div ref={wrapperRef} style={{ display: 'contents' }}>{children}</div>;
};

export default OutsideClickHandler;
