import type * as runtime from "@prisma/client/runtime/client";
import type * as Prisma from "../internal/prismaNamespace";
/**
 * Model Realm
 *
 */
export type RealmModel = runtime.Types.Result.DefaultSelection<Prisma.$RealmPayload>;
export type AggregateRealm = {
    _count: RealmCountAggregateOutputType | null;
    _min: RealmMinAggregateOutputType | null;
    _max: RealmMaxAggregateOutputType | null;
};
export type RealmMinAggregateOutputType = {
    id: string | null;
    realmName: string | null;
    orgSlug: string | null;
    displayName: string | null;
    serviceAccountClientId: string | null;
    serviceAccountSecretEnc: runtime.Bytes | null;
    enabled: boolean | null;
    createdAt: Date | null;
    updatedAt: Date | null;
};
export type RealmMaxAggregateOutputType = {
    id: string | null;
    realmName: string | null;
    orgSlug: string | null;
    displayName: string | null;
    serviceAccountClientId: string | null;
    serviceAccountSecretEnc: runtime.Bytes | null;
    enabled: boolean | null;
    createdAt: Date | null;
    updatedAt: Date | null;
};
export type RealmCountAggregateOutputType = {
    id: number;
    realmName: number;
    orgSlug: number;
    displayName: number;
    serviceAccountClientId: number;
    serviceAccountSecretEnc: number;
    enabled: number;
    createdAt: number;
    updatedAt: number;
    _all: number;
};
export type RealmMinAggregateInputType = {
    id?: true;
    realmName?: true;
    orgSlug?: true;
    displayName?: true;
    serviceAccountClientId?: true;
    serviceAccountSecretEnc?: true;
    enabled?: true;
    createdAt?: true;
    updatedAt?: true;
};
export type RealmMaxAggregateInputType = {
    id?: true;
    realmName?: true;
    orgSlug?: true;
    displayName?: true;
    serviceAccountClientId?: true;
    serviceAccountSecretEnc?: true;
    enabled?: true;
    createdAt?: true;
    updatedAt?: true;
};
export type RealmCountAggregateInputType = {
    id?: true;
    realmName?: true;
    orgSlug?: true;
    displayName?: true;
    serviceAccountClientId?: true;
    serviceAccountSecretEnc?: true;
    enabled?: true;
    createdAt?: true;
    updatedAt?: true;
    _all?: true;
};
export type RealmAggregateArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * Filter which Realm to aggregate.
     */
    where?: Prisma.RealmWhereInput;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     *
     * Determine the order of Realms to fetch.
     */
    orderBy?: Prisma.RealmOrderByWithRelationInput | Prisma.RealmOrderByWithRelationInput[];
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     *
     * Sets the start position
     */
    cursor?: Prisma.RealmWhereUniqueInput;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     *
     * Take `±n` Realms from the position of the cursor.
     */
    take?: number;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     *
     * Skip the first `n` Realms.
     */
    skip?: number;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     *
     * Count returned Realms
    **/
    _count?: true | RealmCountAggregateInputType;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     *
     * Select which fields to find the minimum value
    **/
    _min?: RealmMinAggregateInputType;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     *
     * Select which fields to find the maximum value
    **/
    _max?: RealmMaxAggregateInputType;
};
export type GetRealmAggregateType<T extends RealmAggregateArgs> = {
    [P in keyof T & keyof AggregateRealm]: P extends '_count' | 'count' ? T[P] extends true ? number : Prisma.GetScalarType<T[P], AggregateRealm[P]> : Prisma.GetScalarType<T[P], AggregateRealm[P]>;
};
export type RealmGroupByArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    where?: Prisma.RealmWhereInput;
    orderBy?: Prisma.RealmOrderByWithAggregationInput | Prisma.RealmOrderByWithAggregationInput[];
    by: Prisma.RealmScalarFieldEnum[] | Prisma.RealmScalarFieldEnum;
    having?: Prisma.RealmScalarWhereWithAggregatesInput;
    take?: number;
    skip?: number;
    _count?: RealmCountAggregateInputType | true;
    _min?: RealmMinAggregateInputType;
    _max?: RealmMaxAggregateInputType;
};
export type RealmGroupByOutputType = {
    id: string;
    realmName: string;
    orgSlug: string;
    displayName: string | null;
    serviceAccountClientId: string;
    serviceAccountSecretEnc: runtime.Bytes;
    enabled: boolean;
    createdAt: Date;
    updatedAt: Date;
    _count: RealmCountAggregateOutputType | null;
    _min: RealmMinAggregateOutputType | null;
    _max: RealmMaxAggregateOutputType | null;
};
export type GetRealmGroupByPayload<T extends RealmGroupByArgs> = Prisma.PrismaPromise<Array<Prisma.PickEnumerable<RealmGroupByOutputType, T['by']> & {
    [P in ((keyof T) & (keyof RealmGroupByOutputType))]: P extends '_count' ? T[P] extends boolean ? number : Prisma.GetScalarType<T[P], RealmGroupByOutputType[P]> : Prisma.GetScalarType<T[P], RealmGroupByOutputType[P]>;
}>>;
export type RealmWhereInput = {
    AND?: Prisma.RealmWhereInput | Prisma.RealmWhereInput[];
    OR?: Prisma.RealmWhereInput[];
    NOT?: Prisma.RealmWhereInput | Prisma.RealmWhereInput[];
    id?: Prisma.StringFilter<"Realm"> | string;
    realmName?: Prisma.StringFilter<"Realm"> | string;
    orgSlug?: Prisma.StringFilter<"Realm"> | string;
    displayName?: Prisma.StringNullableFilter<"Realm"> | string | null;
    serviceAccountClientId?: Prisma.StringFilter<"Realm"> | string;
    serviceAccountSecretEnc?: Prisma.BytesFilter<"Realm"> | runtime.Bytes;
    enabled?: Prisma.BoolFilter<"Realm"> | boolean;
    createdAt?: Prisma.DateTimeFilter<"Realm"> | Date | string;
    updatedAt?: Prisma.DateTimeFilter<"Realm"> | Date | string;
};
export type RealmOrderByWithRelationInput = {
    id?: Prisma.SortOrder;
    realmName?: Prisma.SortOrder;
    orgSlug?: Prisma.SortOrder;
    displayName?: Prisma.SortOrderInput | Prisma.SortOrder;
    serviceAccountClientId?: Prisma.SortOrder;
    serviceAccountSecretEnc?: Prisma.SortOrder;
    enabled?: Prisma.SortOrder;
    createdAt?: Prisma.SortOrder;
    updatedAt?: Prisma.SortOrder;
    _relevance?: Prisma.RealmOrderByRelevanceInput;
};
export type RealmWhereUniqueInput = Prisma.AtLeast<{
    id?: string;
    realmName?: string;
    orgSlug?: string;
    AND?: Prisma.RealmWhereInput | Prisma.RealmWhereInput[];
    OR?: Prisma.RealmWhereInput[];
    NOT?: Prisma.RealmWhereInput | Prisma.RealmWhereInput[];
    displayName?: Prisma.StringNullableFilter<"Realm"> | string | null;
    serviceAccountClientId?: Prisma.StringFilter<"Realm"> | string;
    serviceAccountSecretEnc?: Prisma.BytesFilter<"Realm"> | runtime.Bytes;
    enabled?: Prisma.BoolFilter<"Realm"> | boolean;
    createdAt?: Prisma.DateTimeFilter<"Realm"> | Date | string;
    updatedAt?: Prisma.DateTimeFilter<"Realm"> | Date | string;
}, "id" | "realmName" | "orgSlug">;
export type RealmOrderByWithAggregationInput = {
    id?: Prisma.SortOrder;
    realmName?: Prisma.SortOrder;
    orgSlug?: Prisma.SortOrder;
    displayName?: Prisma.SortOrderInput | Prisma.SortOrder;
    serviceAccountClientId?: Prisma.SortOrder;
    serviceAccountSecretEnc?: Prisma.SortOrder;
    enabled?: Prisma.SortOrder;
    createdAt?: Prisma.SortOrder;
    updatedAt?: Prisma.SortOrder;
    _count?: Prisma.RealmCountOrderByAggregateInput;
    _max?: Prisma.RealmMaxOrderByAggregateInput;
    _min?: Prisma.RealmMinOrderByAggregateInput;
};
export type RealmScalarWhereWithAggregatesInput = {
    AND?: Prisma.RealmScalarWhereWithAggregatesInput | Prisma.RealmScalarWhereWithAggregatesInput[];
    OR?: Prisma.RealmScalarWhereWithAggregatesInput[];
    NOT?: Prisma.RealmScalarWhereWithAggregatesInput | Prisma.RealmScalarWhereWithAggregatesInput[];
    id?: Prisma.StringWithAggregatesFilter<"Realm"> | string;
    realmName?: Prisma.StringWithAggregatesFilter<"Realm"> | string;
    orgSlug?: Prisma.StringWithAggregatesFilter<"Realm"> | string;
    displayName?: Prisma.StringNullableWithAggregatesFilter<"Realm"> | string | null;
    serviceAccountClientId?: Prisma.StringWithAggregatesFilter<"Realm"> | string;
    serviceAccountSecretEnc?: Prisma.BytesWithAggregatesFilter<"Realm"> | runtime.Bytes;
    enabled?: Prisma.BoolWithAggregatesFilter<"Realm"> | boolean;
    createdAt?: Prisma.DateTimeWithAggregatesFilter<"Realm"> | Date | string;
    updatedAt?: Prisma.DateTimeWithAggregatesFilter<"Realm"> | Date | string;
};
export type RealmCreateInput = {
    id: string;
    realmName: string;
    orgSlug: string;
    displayName?: string | null;
    serviceAccountClientId: string;
    serviceAccountSecretEnc: runtime.Bytes;
    enabled?: boolean;
    createdAt?: Date | string;
    updatedAt?: Date | string;
};
export type RealmUncheckedCreateInput = {
    id: string;
    realmName: string;
    orgSlug: string;
    displayName?: string | null;
    serviceAccountClientId: string;
    serviceAccountSecretEnc: runtime.Bytes;
    enabled?: boolean;
    createdAt?: Date | string;
    updatedAt?: Date | string;
};
export type RealmUpdateInput = {
    id?: Prisma.StringFieldUpdateOperationsInput | string;
    realmName?: Prisma.StringFieldUpdateOperationsInput | string;
    orgSlug?: Prisma.StringFieldUpdateOperationsInput | string;
    displayName?: Prisma.NullableStringFieldUpdateOperationsInput | string | null;
    serviceAccountClientId?: Prisma.StringFieldUpdateOperationsInput | string;
    serviceAccountSecretEnc?: Prisma.BytesFieldUpdateOperationsInput | runtime.Bytes;
    enabled?: Prisma.BoolFieldUpdateOperationsInput | boolean;
    createdAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
    updatedAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
};
export type RealmUncheckedUpdateInput = {
    id?: Prisma.StringFieldUpdateOperationsInput | string;
    realmName?: Prisma.StringFieldUpdateOperationsInput | string;
    orgSlug?: Prisma.StringFieldUpdateOperationsInput | string;
    displayName?: Prisma.NullableStringFieldUpdateOperationsInput | string | null;
    serviceAccountClientId?: Prisma.StringFieldUpdateOperationsInput | string;
    serviceAccountSecretEnc?: Prisma.BytesFieldUpdateOperationsInput | runtime.Bytes;
    enabled?: Prisma.BoolFieldUpdateOperationsInput | boolean;
    createdAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
    updatedAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
};
export type RealmCreateManyInput = {
    id: string;
    realmName: string;
    orgSlug: string;
    displayName?: string | null;
    serviceAccountClientId: string;
    serviceAccountSecretEnc: runtime.Bytes;
    enabled?: boolean;
    createdAt?: Date | string;
    updatedAt?: Date | string;
};
export type RealmUpdateManyMutationInput = {
    id?: Prisma.StringFieldUpdateOperationsInput | string;
    realmName?: Prisma.StringFieldUpdateOperationsInput | string;
    orgSlug?: Prisma.StringFieldUpdateOperationsInput | string;
    displayName?: Prisma.NullableStringFieldUpdateOperationsInput | string | null;
    serviceAccountClientId?: Prisma.StringFieldUpdateOperationsInput | string;
    serviceAccountSecretEnc?: Prisma.BytesFieldUpdateOperationsInput | runtime.Bytes;
    enabled?: Prisma.BoolFieldUpdateOperationsInput | boolean;
    createdAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
    updatedAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
};
export type RealmUncheckedUpdateManyInput = {
    id?: Prisma.StringFieldUpdateOperationsInput | string;
    realmName?: Prisma.StringFieldUpdateOperationsInput | string;
    orgSlug?: Prisma.StringFieldUpdateOperationsInput | string;
    displayName?: Prisma.NullableStringFieldUpdateOperationsInput | string | null;
    serviceAccountClientId?: Prisma.StringFieldUpdateOperationsInput | string;
    serviceAccountSecretEnc?: Prisma.BytesFieldUpdateOperationsInput | runtime.Bytes;
    enabled?: Prisma.BoolFieldUpdateOperationsInput | boolean;
    createdAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
    updatedAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
};
export type RealmOrderByRelevanceInput = {
    fields: Prisma.RealmOrderByRelevanceFieldEnum | Prisma.RealmOrderByRelevanceFieldEnum[];
    sort: Prisma.SortOrder;
    search: string;
};
export type RealmCountOrderByAggregateInput = {
    id?: Prisma.SortOrder;
    realmName?: Prisma.SortOrder;
    orgSlug?: Prisma.SortOrder;
    displayName?: Prisma.SortOrder;
    serviceAccountClientId?: Prisma.SortOrder;
    serviceAccountSecretEnc?: Prisma.SortOrder;
    enabled?: Prisma.SortOrder;
    createdAt?: Prisma.SortOrder;
    updatedAt?: Prisma.SortOrder;
};
export type RealmMaxOrderByAggregateInput = {
    id?: Prisma.SortOrder;
    realmName?: Prisma.SortOrder;
    orgSlug?: Prisma.SortOrder;
    displayName?: Prisma.SortOrder;
    serviceAccountClientId?: Prisma.SortOrder;
    serviceAccountSecretEnc?: Prisma.SortOrder;
    enabled?: Prisma.SortOrder;
    createdAt?: Prisma.SortOrder;
    updatedAt?: Prisma.SortOrder;
};
export type RealmMinOrderByAggregateInput = {
    id?: Prisma.SortOrder;
    realmName?: Prisma.SortOrder;
    orgSlug?: Prisma.SortOrder;
    displayName?: Prisma.SortOrder;
    serviceAccountClientId?: Prisma.SortOrder;
    serviceAccountSecretEnc?: Prisma.SortOrder;
    enabled?: Prisma.SortOrder;
    createdAt?: Prisma.SortOrder;
    updatedAt?: Prisma.SortOrder;
};
export type StringFieldUpdateOperationsInput = {
    set?: string;
};
export type NullableStringFieldUpdateOperationsInput = {
    set?: string | null;
};
export type BytesFieldUpdateOperationsInput = {
    set?: runtime.Bytes;
};
export type BoolFieldUpdateOperationsInput = {
    set?: boolean;
};
export type DateTimeFieldUpdateOperationsInput = {
    set?: Date | string;
};
export type RealmSelect<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = runtime.Types.Extensions.GetSelect<{
    id?: boolean;
    realmName?: boolean;
    orgSlug?: boolean;
    displayName?: boolean;
    serviceAccountClientId?: boolean;
    serviceAccountSecretEnc?: boolean;
    enabled?: boolean;
    createdAt?: boolean;
    updatedAt?: boolean;
}, ExtArgs["result"]["realm"]>;
export type RealmSelectScalar = {
    id?: boolean;
    realmName?: boolean;
    orgSlug?: boolean;
    displayName?: boolean;
    serviceAccountClientId?: boolean;
    serviceAccountSecretEnc?: boolean;
    enabled?: boolean;
    createdAt?: boolean;
    updatedAt?: boolean;
};
export type RealmOmit<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = runtime.Types.Extensions.GetOmit<"id" | "realmName" | "orgSlug" | "displayName" | "serviceAccountClientId" | "serviceAccountSecretEnc" | "enabled" | "createdAt" | "updatedAt", ExtArgs["result"]["realm"]>;
export type $RealmPayload<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    name: "Realm";
    objects: {};
    scalars: runtime.Types.Extensions.GetPayloadResult<{
        id: string;
        realmName: string;
        orgSlug: string;
        displayName: string | null;
        serviceAccountClientId: string;
        serviceAccountSecretEnc: runtime.Bytes;
        enabled: boolean;
        createdAt: Date;
        updatedAt: Date;
    }, ExtArgs["result"]["realm"]>;
    composites: {};
};
export type RealmGetPayload<S extends boolean | null | undefined | RealmDefaultArgs> = runtime.Types.Result.GetResult<Prisma.$RealmPayload, S>;
export type RealmCountArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = Omit<RealmFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
    select?: RealmCountAggregateInputType | true;
};
export interface RealmDelegate<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: {
        types: Prisma.TypeMap<ExtArgs>['model']['Realm'];
        meta: {
            name: 'Realm';
        };
    };
    /**
     * Find zero or one Realm that matches the filter.
     * @param {RealmFindUniqueArgs} args - Arguments to find a Realm
     * @example
     * // Get one Realm
     * const realm = await prisma.realm.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends RealmFindUniqueArgs>(args: Prisma.SelectSubset<T, RealmFindUniqueArgs<ExtArgs>>): Prisma.Prisma__RealmClient<runtime.Types.Result.GetResult<Prisma.$RealmPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>;
    /**
     * Find one Realm that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {RealmFindUniqueOrThrowArgs} args - Arguments to find a Realm
     * @example
     * // Get one Realm
     * const realm = await prisma.realm.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends RealmFindUniqueOrThrowArgs>(args: Prisma.SelectSubset<T, RealmFindUniqueOrThrowArgs<ExtArgs>>): Prisma.Prisma__RealmClient<runtime.Types.Result.GetResult<Prisma.$RealmPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>;
    /**
     * Find the first Realm that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {RealmFindFirstArgs} args - Arguments to find a Realm
     * @example
     * // Get one Realm
     * const realm = await prisma.realm.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends RealmFindFirstArgs>(args?: Prisma.SelectSubset<T, RealmFindFirstArgs<ExtArgs>>): Prisma.Prisma__RealmClient<runtime.Types.Result.GetResult<Prisma.$RealmPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>;
    /**
     * Find the first Realm that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {RealmFindFirstOrThrowArgs} args - Arguments to find a Realm
     * @example
     * // Get one Realm
     * const realm = await prisma.realm.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends RealmFindFirstOrThrowArgs>(args?: Prisma.SelectSubset<T, RealmFindFirstOrThrowArgs<ExtArgs>>): Prisma.Prisma__RealmClient<runtime.Types.Result.GetResult<Prisma.$RealmPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>;
    /**
     * Find zero or more Realms that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {RealmFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all Realms
     * const realms = await prisma.realm.findMany()
     *
     * // Get first 10 Realms
     * const realms = await prisma.realm.findMany({ take: 10 })
     *
     * // Only select the `id`
     * const realmWithIdOnly = await prisma.realm.findMany({ select: { id: true } })
     *
     */
    findMany<T extends RealmFindManyArgs>(args?: Prisma.SelectSubset<T, RealmFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<runtime.Types.Result.GetResult<Prisma.$RealmPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>;
    /**
     * Create a Realm.
     * @param {RealmCreateArgs} args - Arguments to create a Realm.
     * @example
     * // Create one Realm
     * const Realm = await prisma.realm.create({
     *   data: {
     *     // ... data to create a Realm
     *   }
     * })
     *
     */
    create<T extends RealmCreateArgs>(args: Prisma.SelectSubset<T, RealmCreateArgs<ExtArgs>>): Prisma.Prisma__RealmClient<runtime.Types.Result.GetResult<Prisma.$RealmPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>;
    /**
     * Create many Realms.
     * @param {RealmCreateManyArgs} args - Arguments to create many Realms.
     * @example
     * // Create many Realms
     * const realm = await prisma.realm.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *
     */
    createMany<T extends RealmCreateManyArgs>(args?: Prisma.SelectSubset<T, RealmCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<Prisma.BatchPayload>;
    /**
     * Delete a Realm.
     * @param {RealmDeleteArgs} args - Arguments to delete one Realm.
     * @example
     * // Delete one Realm
     * const Realm = await prisma.realm.delete({
     *   where: {
     *     // ... filter to delete one Realm
     *   }
     * })
     *
     */
    delete<T extends RealmDeleteArgs>(args: Prisma.SelectSubset<T, RealmDeleteArgs<ExtArgs>>): Prisma.Prisma__RealmClient<runtime.Types.Result.GetResult<Prisma.$RealmPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>;
    /**
     * Update one Realm.
     * @param {RealmUpdateArgs} args - Arguments to update one Realm.
     * @example
     * // Update one Realm
     * const realm = await prisma.realm.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     *
     */
    update<T extends RealmUpdateArgs>(args: Prisma.SelectSubset<T, RealmUpdateArgs<ExtArgs>>): Prisma.Prisma__RealmClient<runtime.Types.Result.GetResult<Prisma.$RealmPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>;
    /**
     * Delete zero or more Realms.
     * @param {RealmDeleteManyArgs} args - Arguments to filter Realms to delete.
     * @example
     * // Delete a few Realms
     * const { count } = await prisma.realm.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     *
     */
    deleteMany<T extends RealmDeleteManyArgs>(args?: Prisma.SelectSubset<T, RealmDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<Prisma.BatchPayload>;
    /**
     * Update zero or more Realms.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {RealmUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many Realms
     * const realm = await prisma.realm.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     *
     */
    updateMany<T extends RealmUpdateManyArgs>(args: Prisma.SelectSubset<T, RealmUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<Prisma.BatchPayload>;
    /**
     * Create or update one Realm.
     * @param {RealmUpsertArgs} args - Arguments to update or create a Realm.
     * @example
     * // Update or create a Realm
     * const realm = await prisma.realm.upsert({
     *   create: {
     *     // ... data to create a Realm
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the Realm we want to update
     *   }
     * })
     */
    upsert<T extends RealmUpsertArgs>(args: Prisma.SelectSubset<T, RealmUpsertArgs<ExtArgs>>): Prisma.Prisma__RealmClient<runtime.Types.Result.GetResult<Prisma.$RealmPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>;
    /**
     * Count the number of Realms.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {RealmCountArgs} args - Arguments to filter Realms to count.
     * @example
     * // Count the number of Realms
     * const count = await prisma.realm.count({
     *   where: {
     *     // ... the filter for the Realms we want to count
     *   }
     * })
    **/
    count<T extends RealmCountArgs>(args?: Prisma.Subset<T, RealmCountArgs>): Prisma.PrismaPromise<T extends runtime.Types.Utils.Record<'select', any> ? T['select'] extends true ? number : Prisma.GetScalarType<T['select'], RealmCountAggregateOutputType> : number>;
    /**
     * Allows you to perform aggregations operations on a Realm.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {RealmAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends RealmAggregateArgs>(args: Prisma.Subset<T, RealmAggregateArgs>): Prisma.PrismaPromise<GetRealmAggregateType<T>>;
    /**
     * Group by Realm.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {RealmGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     *
    **/
    groupBy<T extends RealmGroupByArgs, HasSelectOrTake extends Prisma.Or<Prisma.Extends<'skip', Prisma.Keys<T>>, Prisma.Extends<'take', Prisma.Keys<T>>>, OrderByArg extends Prisma.True extends HasSelectOrTake ? {
        orderBy: RealmGroupByArgs['orderBy'];
    } : {
        orderBy?: RealmGroupByArgs['orderBy'];
    }, OrderFields extends Prisma.ExcludeUnderscoreKeys<Prisma.Keys<Prisma.MaybeTupleToUnion<T['orderBy']>>>, ByFields extends Prisma.MaybeTupleToUnion<T['by']>, ByValid extends Prisma.Has<ByFields, OrderFields>, HavingFields extends Prisma.GetHavingFields<T['having']>, HavingValid extends Prisma.Has<ByFields, HavingFields>, ByEmpty extends T['by'] extends never[] ? Prisma.True : Prisma.False, InputErrors extends ByEmpty extends Prisma.True ? `Error: "by" must not be empty.` : HavingValid extends Prisma.False ? {
        [P in HavingFields]: P extends ByFields ? never : P extends string ? `Error: Field "${P}" used in "having" needs to be provided in "by".` : [
            Error,
            'Field ',
            P,
            ` in "having" needs to be provided in "by"`
        ];
    }[HavingFields] : 'take' extends Prisma.Keys<T> ? 'orderBy' extends Prisma.Keys<T> ? ByValid extends Prisma.True ? {} : {
        [P in OrderFields]: P extends ByFields ? never : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`;
    }[OrderFields] : 'Error: If you provide "take", you also need to provide "orderBy"' : 'skip' extends Prisma.Keys<T> ? 'orderBy' extends Prisma.Keys<T> ? ByValid extends Prisma.True ? {} : {
        [P in OrderFields]: P extends ByFields ? never : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`;
    }[OrderFields] : 'Error: If you provide "skip", you also need to provide "orderBy"' : ByValid extends Prisma.True ? {} : {
        [P in OrderFields]: P extends ByFields ? never : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`;
    }[OrderFields]>(args: Prisma.SubsetIntersection<T, RealmGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetRealmGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>;
    /**
     * Fields of the Realm model
     */
    readonly fields: RealmFieldRefs;
}
/**
 * The delegate class that acts as a "Promise-like" for Realm.
 * Why is this prefixed with `Prisma__`?
 * Because we want to prevent naming conflicts as mentioned in
 * https://github.com/prisma/prisma-client-js/issues/707
 */
export interface Prisma__RealmClient<T, Null = never, ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise";
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): runtime.Types.Utils.JsPromise<TResult1 | TResult2>;
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): runtime.Types.Utils.JsPromise<T | TResult>;
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): runtime.Types.Utils.JsPromise<T>;
}
/**
 * Fields of the Realm model
 */
export interface RealmFieldRefs {
    readonly id: Prisma.FieldRef<"Realm", 'String'>;
    readonly realmName: Prisma.FieldRef<"Realm", 'String'>;
    readonly orgSlug: Prisma.FieldRef<"Realm", 'String'>;
    readonly displayName: Prisma.FieldRef<"Realm", 'String'>;
    readonly serviceAccountClientId: Prisma.FieldRef<"Realm", 'String'>;
    readonly serviceAccountSecretEnc: Prisma.FieldRef<"Realm", 'Bytes'>;
    readonly enabled: Prisma.FieldRef<"Realm", 'Boolean'>;
    readonly createdAt: Prisma.FieldRef<"Realm", 'DateTime'>;
    readonly updatedAt: Prisma.FieldRef<"Realm", 'DateTime'>;
}
/**
 * Realm findUnique
 */
export type RealmFindUniqueArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Realm
     */
    select?: Prisma.RealmSelect<ExtArgs> | null;
    /**
     * Omit specific fields from the Realm
     */
    omit?: Prisma.RealmOmit<ExtArgs> | null;
    /**
     * Filter, which Realm to fetch.
     */
    where: Prisma.RealmWhereUniqueInput;
};
/**
 * Realm findUniqueOrThrow
 */
export type RealmFindUniqueOrThrowArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Realm
     */
    select?: Prisma.RealmSelect<ExtArgs> | null;
    /**
     * Omit specific fields from the Realm
     */
    omit?: Prisma.RealmOmit<ExtArgs> | null;
    /**
     * Filter, which Realm to fetch.
     */
    where: Prisma.RealmWhereUniqueInput;
};
/**
 * Realm findFirst
 */
export type RealmFindFirstArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Realm
     */
    select?: Prisma.RealmSelect<ExtArgs> | null;
    /**
     * Omit specific fields from the Realm
     */
    omit?: Prisma.RealmOmit<ExtArgs> | null;
    /**
     * Filter, which Realm to fetch.
     */
    where?: Prisma.RealmWhereInput;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     *
     * Determine the order of Realms to fetch.
     */
    orderBy?: Prisma.RealmOrderByWithRelationInput | Prisma.RealmOrderByWithRelationInput[];
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     *
     * Sets the position for searching for Realms.
     */
    cursor?: Prisma.RealmWhereUniqueInput;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     *
     * Take `±n` Realms from the position of the cursor.
     */
    take?: number;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     *
     * Skip the first `n` Realms.
     */
    skip?: number;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     *
     * Filter by unique combinations of Realms.
     */
    distinct?: Prisma.RealmScalarFieldEnum | Prisma.RealmScalarFieldEnum[];
};
/**
 * Realm findFirstOrThrow
 */
export type RealmFindFirstOrThrowArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Realm
     */
    select?: Prisma.RealmSelect<ExtArgs> | null;
    /**
     * Omit specific fields from the Realm
     */
    omit?: Prisma.RealmOmit<ExtArgs> | null;
    /**
     * Filter, which Realm to fetch.
     */
    where?: Prisma.RealmWhereInput;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     *
     * Determine the order of Realms to fetch.
     */
    orderBy?: Prisma.RealmOrderByWithRelationInput | Prisma.RealmOrderByWithRelationInput[];
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     *
     * Sets the position for searching for Realms.
     */
    cursor?: Prisma.RealmWhereUniqueInput;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     *
     * Take `±n` Realms from the position of the cursor.
     */
    take?: number;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     *
     * Skip the first `n` Realms.
     */
    skip?: number;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     *
     * Filter by unique combinations of Realms.
     */
    distinct?: Prisma.RealmScalarFieldEnum | Prisma.RealmScalarFieldEnum[];
};
/**
 * Realm findMany
 */
export type RealmFindManyArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Realm
     */
    select?: Prisma.RealmSelect<ExtArgs> | null;
    /**
     * Omit specific fields from the Realm
     */
    omit?: Prisma.RealmOmit<ExtArgs> | null;
    /**
     * Filter, which Realms to fetch.
     */
    where?: Prisma.RealmWhereInput;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     *
     * Determine the order of Realms to fetch.
     */
    orderBy?: Prisma.RealmOrderByWithRelationInput | Prisma.RealmOrderByWithRelationInput[];
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     *
     * Sets the position for listing Realms.
     */
    cursor?: Prisma.RealmWhereUniqueInput;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     *
     * Take `±n` Realms from the position of the cursor.
     */
    take?: number;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     *
     * Skip the first `n` Realms.
     */
    skip?: number;
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     *
     * Filter by unique combinations of Realms.
     */
    distinct?: Prisma.RealmScalarFieldEnum | Prisma.RealmScalarFieldEnum[];
};
/**
 * Realm create
 */
export type RealmCreateArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Realm
     */
    select?: Prisma.RealmSelect<ExtArgs> | null;
    /**
     * Omit specific fields from the Realm
     */
    omit?: Prisma.RealmOmit<ExtArgs> | null;
    /**
     * The data needed to create a Realm.
     */
    data: Prisma.XOR<Prisma.RealmCreateInput, Prisma.RealmUncheckedCreateInput>;
};
/**
 * Realm createMany
 */
export type RealmCreateManyArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * The data used to create many Realms.
     */
    data: Prisma.RealmCreateManyInput | Prisma.RealmCreateManyInput[];
    skipDuplicates?: boolean;
};
/**
 * Realm update
 */
export type RealmUpdateArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Realm
     */
    select?: Prisma.RealmSelect<ExtArgs> | null;
    /**
     * Omit specific fields from the Realm
     */
    omit?: Prisma.RealmOmit<ExtArgs> | null;
    /**
     * The data needed to update a Realm.
     */
    data: Prisma.XOR<Prisma.RealmUpdateInput, Prisma.RealmUncheckedUpdateInput>;
    /**
     * Choose, which Realm to update.
     */
    where: Prisma.RealmWhereUniqueInput;
};
/**
 * Realm updateMany
 */
export type RealmUpdateManyArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * The data used to update Realms.
     */
    data: Prisma.XOR<Prisma.RealmUpdateManyMutationInput, Prisma.RealmUncheckedUpdateManyInput>;
    /**
     * Filter which Realms to update
     */
    where?: Prisma.RealmWhereInput;
    /**
     * Limit how many Realms to update.
     */
    limit?: number;
};
/**
 * Realm upsert
 */
export type RealmUpsertArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Realm
     */
    select?: Prisma.RealmSelect<ExtArgs> | null;
    /**
     * Omit specific fields from the Realm
     */
    omit?: Prisma.RealmOmit<ExtArgs> | null;
    /**
     * The filter to search for the Realm to update in case it exists.
     */
    where: Prisma.RealmWhereUniqueInput;
    /**
     * In case the Realm found by the `where` argument doesn't exist, create a new Realm with this data.
     */
    create: Prisma.XOR<Prisma.RealmCreateInput, Prisma.RealmUncheckedCreateInput>;
    /**
     * In case the Realm was found with the provided `where` argument, update it with this data.
     */
    update: Prisma.XOR<Prisma.RealmUpdateInput, Prisma.RealmUncheckedUpdateInput>;
};
/**
 * Realm delete
 */
export type RealmDeleteArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Realm
     */
    select?: Prisma.RealmSelect<ExtArgs> | null;
    /**
     * Omit specific fields from the Realm
     */
    omit?: Prisma.RealmOmit<ExtArgs> | null;
    /**
     * Filter which Realm to delete.
     */
    where: Prisma.RealmWhereUniqueInput;
};
/**
 * Realm deleteMany
 */
export type RealmDeleteManyArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * Filter which Realms to delete
     */
    where?: Prisma.RealmWhereInput;
    /**
     * Limit how many Realms to delete.
     */
    limit?: number;
};
/**
 * Realm without action
 */
export type RealmDefaultArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Realm
     */
    select?: Prisma.RealmSelect<ExtArgs> | null;
    /**
     * Omit specific fields from the Realm
     */
    omit?: Prisma.RealmOmit<ExtArgs> | null;
};
