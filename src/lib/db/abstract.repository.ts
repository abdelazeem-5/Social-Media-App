import { Model, FilterQuery, QueryOptions } from "mongoose";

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
}