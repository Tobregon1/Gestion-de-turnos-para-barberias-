"use client";

import { useEffect } from "react";
import { useBarberStore } from "@/store/useBarberStore";

export default function StoreHydrator() {
  const hydrateFromServer = useBarberStore((state) => state.hydrateFromServer);

  useEffect(() => {
    void hydrateFromServer();
  }, [hydrateFromServer]);

  return null;
}
