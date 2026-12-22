import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Campaign, DealRow } from "@/lib/deals";

export type OwnCampaign = Campaign & { deals: Partial<Record<DealRow["status"], number>>; waiting: number };

export const useCampaigns = () => useQuery({ queryKey: ["campaigns"], queryFn: () => api<OwnCampaign[]>("/campaigns") });
