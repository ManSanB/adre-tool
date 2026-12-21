package cl.ufro.adre.model;

import java.util.List;

/** Nodo de la taxonomía jerárquica. Las hojas tienen una lista de hijos vacía. */
public record Category(String id, String name, String description, List<Category> children) {
    public Category {
        children = children == null ? List.of() : children;
    }
}
