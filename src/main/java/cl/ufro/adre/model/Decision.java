package cl.ufro.adre.model;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

/**
 * Registro de una decisión arquitectónica (ADR-E).
 * Se usan campos públicos para mantener el prototipo compacto.
 */
@Entity
@Table(name = "decisions")
public class Decision {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    /** Identificador legible (ADR-001). Se asigna al crear y no cambia. */
    public String code;

    /** No se modifica después de crear la decisión. */
    @Column(nullable = false)
    public String title;

    /** Propuesta | Adoptada | Rechazada | Reemplazada */
    @Column(nullable = false)
    public String status;

    /** Una decisión puede tener varias categorías (ids de taxonomy.json). */
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "decision_categories", joinColumns = @JoinColumn(name = "decision_id"))
    @Column(name = "category_id")
    public Set<String> categories = new HashSet<>();

    public String primaryDomain;
    public String category;
    public String subcategory;
    @ElementCollection(fetch = FetchType.EAGER)
    public Set<String> secondaryDomains = new HashSet<>();
    @Column(length=4000) public String secondaryEvidence;
    @ElementCollection(fetch = FetchType.EAGER)
    public Set<String> facets = new HashSet<>();
    @ElementCollection(fetch = FetchType.EAGER)
    public Set<String> perspectives = new HashSet<>();
    @Column(length=4000) public String evidence;
    @Column(length=4000) public String provenance;
    @Column(length=4000) public String ambiguity;
    @ElementCollection(fetch = FetchType.EAGER)
    public Set<Consequence> impacts = new HashSet<>();
    @Embeddable
    public static class Consequence {

        public String kind;

        public String timing;

        @Column(length = 4000)
        public String description;

        @Override
        public boolean equals(Object obj) {
            if (this == obj) {
                return true;
            }

            if (!(obj instanceof Consequence other)) {
                return false;
            }

            return Objects.equals(kind, other.kind)
                    && Objects.equals(timing, other.timing)
                    && Objects.equals(description, other.description);
        }

        @Override
        public int hashCode() {
            return Objects.hash(kind, timing, description);
        }
    }
    // ---- Detalles ----
    @Column(length = 4000, nullable = false)
    public String context;

    @Column(name = "decision_text", length = 4000, nullable = false)
    public String decision;

    @Column(length = 4000)
    public String alternatives;

    @Column(length = 4000)
    public String consequences;

    // ---- Explicabilidad ----
    @Column(length = 4000, nullable = false)
    public String justification;

    @Column(length = 2000)
    public String whatIf;

    @Column(length = 2000)
    public String whoAffected;

    @Column(length = 2000)
    public String whereApplies;

    @Column(length = 2000)
    public String whenDecided;

    /** Propósitos de la explicación: Justificar, Mejorar, Evaluar, Gestionar, Aprender. */
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "decision_purposes", joinColumns = @JoinColumn(name = "decision_id"))
    @Column(name = "purpose")
    public Set<String> purposes = new HashSet<>();

    public LocalDate createdAt;

    /** Ids de decisiones relacionadas (aristas del grafo). */
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "decision_related", joinColumns = @JoinColumn(name = "decision_id"))
    @Column(name = "related_id")
    public Set<Long> related = new HashSet<>();
}
