import { useEffect, useState } from 'react';

/** 받은 파일을 화면에 보여줄 주소. 쓰지 않게 되면 메모리에서 지운다 */
export const useBlobUrl = (blob: Blob | undefined) => {
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    if (!blob) {
      setUrl(undefined);
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);

  return url;
};
