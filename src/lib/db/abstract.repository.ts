import {FilterQuery , HydratedDocument , Model , PopulateOptions , QueryOptions , SortOrder} from "mongoose";

interface FindManyOptions {
    sort?: Record<string, SortOrder>;
    skip?: number;
    limit?: number;
    populate?: string | PopulateOptions | (string | PopulateOptions)[];
}

export abstract class AbstractRepository<T> {

    protected constructor(private readonly model: Model<T>) {}

    async create(data: Partial<T>) {
    return this.model.create(data);
    }

    async update(
        filter: FilterQuery<T>,
        newData: Partial<T>,
        options: QueryOptions = {}
    ) 
    {
        return this.model.findOneAndUpdate(filter, newData, options);
    }

    async delete(filter: FilterQuery<T>) {
        return this.model.deleteOne(filter);
    }

    async findOne(filter: FilterQuery<T>) {
    return this.model.findOne(filter);
    }

    async findMany(filter: FilterQuery<T>) {
        return this.model.find(filter);
    }

    async getMany(filter: FilterQuery<T> , options: FindManyOptions = {}): Promise<HydratedDocument<T>[]> {
        const query = this.model.find(filter);

        if (options.sort) query.sort(options.sort);
        if (options.skip !== undefined) query.skip(options.skip);
        if (options.limit !== undefined) query.limit(options.limit);
        if (typeof options.populate === "string") {
            query.populate(options.populate);
        } else if (options.populate) {
            query.populate(options.populate);
        }

        return query.exec();
    }
}
